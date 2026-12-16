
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

const CUSTOMER_ORDERS_KEY = "thue_vot_customer_orders";

function readSavedOrders() {
  try {
    return JSON.parse(localStorage.getItem(CUSTOMER_ORDERS_KEY) || "[]");
  } catch {
    return [];
  }
}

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
  const [makeupRequests, setMakeupRequests] = useState([]);
  const [stopRequests, setStopRequests] = useState([]);
  const [adminMessage, setAdminMessage] = useState("");

  // Lịch của khách
  const [savedOrders, setSavedOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [mySchedule, setMySchedule] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleMessage, setScheduleMessage] = useState("");

  const [makeupBookingId, setMakeupBookingId] = useState("");
  const [makeupDate, setMakeupDate] = useState("");
  const [makeupSlot, setMakeupSlot] = useState(slots[0]);

  const isAdmin =
    session?.user?.app_metadata?.role === "admin";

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

  // Khôi phục danh sách đơn đã lưu trên trình duyệt khách
  useEffect(() => {
    const orders = readSavedOrders();
    setSavedOrders(orders);

    if (orders.length > 0) {
      setSelectedOrder(orders[0]);
    }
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

  // Lưu quyền truy cập lịch thuê trên thiết bị khách
  function saveCustomerOrder(order) {
    const current = readSavedOrders();
    const updated = [
      order,
      ...current.filter((item) => item.id !== order.id)
    ];

    localStorage.setItem(
      CUSTOMER_ORDERS_KEY,
      JSON.stringify(updated)
    );

    setSavedOrders(updated);
    setSelectedOrder(order);
  }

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

      const newOrder = {
        id: result.order_id,
        token: result.payment_token,
        amount: totalFee,
        customerName: form.customer_name.trim()
      };

      saveCustomerOrder(newOrder);

      setPaymentOrder(newOrder);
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

  // Tải thời khóa biểu của khách
  async function loadMySchedule(order = selectedOrder) {
    if (!order) {
      setScheduleMessage("Bạn chưa có đơn thuê được lưu trên thiết bị này.");
      return;
    }

    setScheduleLoading(true);
    setScheduleMessage("");

    try {
      const { data, error } = await supabase.rpc(
        "customer_get_my_schedule",
        {
          p_order_id: order.id,
          p_payment_token: order.token
        }
      );

      if (error) throw error;

      setMySchedule(data || []);
      setSelectedOrder(order);
    } catch (error) {
      setScheduleMessage(
        error.message || "Không tải được thời khóa biểu."
      );
    } finally {
      setScheduleLoading(false);
    }
  }

  useEffect(() => {
    if (view === "schedule" && selectedOrder) {
      loadMySchedule(selectedOrder);
    }
  }, [view, selectedOrder?.id]);

  // Khách gửi yêu cầu học bù
  async function requestMakeup(e) {
    e.preventDefault();

    if (!selectedOrder || !makeupBookingId) {
      setScheduleMessage("Vui lòng chọn buổi muốn học bù.");
      return;
    }

    if (!makeupDate || makeupDate < today) {
      setScheduleMessage("Vui lòng chọn ngày học bù hợp lệ.");
      return;
    }

    setBusy(true);
    setScheduleMessage("");

    try {
      const { error } = await supabase.rpc(
        "customer_request_makeup",
        {
          p_order_id: selectedOrder.id,
          p_payment_token: selectedOrder.token,
          p_booking_id: makeupBookingId,
          p_requested_date: makeupDate,
          p_requested_class_slot: makeupSlot
        }
      );

      if (error) throw error;

      setScheduleMessage(
        "Đã gửi yêu cầu học bù. Vui lòng chờ chủ vợt xác nhận."
      );

      setMakeupBookingId("");
      setMakeupDate("");

      await loadMySchedule(selectedOrder);
    } catch (error) {
      setScheduleMessage(
        error.message || "Không gửi được yêu cầu học bù."
      );
    } finally {
      setBusy(false);
    }
  }

  // Khách yêu cầu hủy thuê
  async function requestStopRental() {
    if (!selectedOrder) return;

    const accepted = window.confirm(
      "Bạn có chắc chắn muốn gửi yêu cầu hủy thuê? Yêu cầu sẽ chờ chủ vợt xác nhận."
    );

    if (!accepted) return;

    setBusy(true);
    setScheduleMessage("");

    try {
      const { error } = await supabase.rpc(
        "customer_request_stop_rental",
        {
          p_order_id: selectedOrder.id,
          p_payment_token: selectedOrder.token,
          p_reason: "Khách yêu cầu ngừng thuê."
        }
      );

      if (error) throw error;

      setScheduleMessage(
        "Đã gửi yêu cầu hủy thuê. Chủ vợt sẽ xem xét và xác nhận."
      );
    } catch (error) {
      setScheduleMessage(
        error.message || "Không gửi được yêu cầu hủy thuê."
      );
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

  // Tải dữ liệu trang quản trị
  async function loadAdminData() {
    setAdminBusy(true);
    setAdminMessage("");

    try {
      const results = await Promise.all([
        supabase.rpc("admin_get_pending_payments"),
        supabase.rpc("admin_get_makeup_requests"),
        supabase.rpc("admin_get_stop_rental_requests")
      ]);

      const labels = [
        "Danh sách thanh toán",
        "Yêu cầu học bù",
        "Yêu cầu hủy thuê"
      ];

      for (let i = 0; i < results.length; i++) {
        if (results[i].error) {
          throw new Error(
            labels[i] + ": " + results[i].error.message
          );
        }
      }

      setPendingOrders(results[0].data || []);
      setMakeupRequests(results[1].data || []);
      setStopRequests(results[2].data || []);
    } catch (error) {
      setAdminMessage(
        error.message || "Không tải được dữ liệu quản trị."
      );
    } finally {
      setAdminBusy(false);
    }
  }

  useEffect(() => {
    if (view === "admin" && isAdmin) {
      loadAdminData();
    }
  }, [view, isAdmin]);

  // Chủ xác nhận đã nhận tiền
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
      await loadAdminData();
    } catch (error) {
      setAdminMessage(
        error.message || "Không thể xác nhận thanh toán."
      );
    } finally {
      setAdminBusy(false);
    }
  }

  // Chủ duyệt hoặc từ chối học bù
  async function adminDecideMakeup(requestId, approve) {
    const accepted = window.confirm(
      approve
        ? "Bạn muốn chấp nhận lịch học bù này?"
        : "Bạn muốn từ chối yêu cầu học bù này?"
    );

    if (!accepted) return;

    setAdminBusy(true);
    setAdminMessage("");

    try {
      const { error } = await supabase.rpc(
        "admin_decide_makeup_request",
        {
          p_request_id: requestId,
          p_approve: approve
        }
      );

      if (error) throw error;

      setAdminMessage(
        approve ? "Đã duyệt lịch học bù." : "Đã từ chối yêu cầu học bù."
      );

      await loadAdminData();
    } catch (error) {
      setAdminMessage(error.message || "Không xử lý được yêu cầu.");
    } finally {
      setAdminBusy(false);
    }
  }

  // Chủ duyệt hoặc từ chối hủy thuê
  async function adminDecideStop(requestId, approve) {
    const accepted = window.confirm(
      approve
        ? "Bạn xác nhận khách được ngừng thuê? Các buổi chưa diễn ra sẽ bị hủy."
        : "Bạn muốn từ chối yêu cầu ngừng thuê này?"
    );

    if (!accepted) return;

    setAdminBusy(true);
    setAdminMessage("");

    try {
      const { error } = await supabase.rpc(
        "admin_decide_stop_rental",
        {
          p_request_id: requestId,
          p_approve: approve,
          p_note: null
        }
      );

      if (error) throw error;

      setAdminMessage(
        approve ? "Đã xác nhận ngừng thuê." : "Đã từ chối yêu cầu ngừng thuê."
      );

      await loadAdminData();
    } catch (error) {
      setAdminMessage(error.message || "Không xử lý được yêu cầu.");
    } finally {
      setAdminBusy(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setView("booking");
    setPendingOrders([]);
    setMakeupRequests([]);
    setStopRequests([]);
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
            href="#schedule"
            onClick={() => setView("schedule")}
          >
            Thời khóa biểu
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

      {view === "schedule" && (
        <main className="content" id="schedule">
          <section className="booking-form">
            <p className="eyebrow">MY SCHEDULE</p>
            <h2>Thời khóa biểu của tôi</h2>

            {savedOrders.length === 0 ? (
              <>
                <p className="hint">
                  Thiết bị này chưa lưu đơn thuê nào. Hãy đặt thuê trên thiết bị
                  này để xem thời khóa biểu.
                </p>
                <button
                  className="submit"
                  onClick={() => setView("booking")}
                >
                  ĐẶT THUÊ VỢT
                </button>
              </>
            ) : (
              <>
                {savedOrders.length > 1 && (
                  <label>
                    Chọn đơn thuê
                    <select
                      value={selectedOrder?.id || ""}
                      onChange={(e) => {
                        const order = savedOrders.find(
                          (item) => item.id === e.target.value
                        );
                        setSelectedOrder(order || null);
                      }}
                    >
                      {savedOrders.map((order) => (
                        <option key={order.id} value={order.id}>
                          {order.customerName || "Đơn thuê"} - {order.id.slice(0, 8)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {selectedOrder && (
                  <>
                    <p className="hint">
                      Khách thuê: <b>{selectedOrder.customerName}</b>
                    </p>

                    <p className="hint">
                      Mã đơn: <b>{selectedOrder.id}</b>
                    </p>

                    <button
                      type="button"
                      className="main-button"
                      onClick={() => loadMySchedule(selectedOrder)}
                      disabled={scheduleLoading}
                    >
                      {scheduleLoading ? "ĐANG TẢI..." : "LÀM MỚI THỜI KHÓA BIỂU"}
                    </button>

                    {scheduleMessage && (
                      <p className="hint">{scheduleMessage}</p>
                    )}

                    <h3>Các buổi thuê</h3>

                    {scheduleLoading ? (
                      <p>Đang tải lịch...</p>
                    ) : mySchedule.length === 0 ? (
                      <p>Đơn này chưa có lịch học theo ca.</p>
                    ) : (
                      <div className="admin-orders">
                        {mySchedule.map((item) => (
                          <div
                            className="success"
                            key={item.booking_id}
                            style={{ marginBottom: 12 }}
                          >
                            <p>
                              <b>
                                {new Date(
                                  item.class_date + "T00:00:00"
                                ).toLocaleDateString("vi-VN")}
                              </b>
                            </p>

                            <p>Khung giờ: <b>{item.class_slot || "Chưa có"}</b></p>

                            <p>
                              Trạng thái:{" "}
                              <b>
                                {item.booking_status === "cancelled"
                                  ? "Đã hủy"
                                  : item.booking_status === "completed"
                                    ? "Đã hoàn thành"
                                    : item.is_makeup
                                      ? "Buổi học bù"
                                      : "Đã xếp lịch"}
                              </b>
                            </p>

                            {item.booking_status !== "cancelled" &&
                              item.booking_status !== "completed" && (
                                <button
                                  type="button"
                                  className="main-button"
                                  onClick={() => {
                                    setMakeupBookingId(item.booking_id);
                                    setMakeupDate("");
                                  }}
                                >
                                  CHỌN BUỔI NÀY ĐỂ XIN HỌC BÙ
                                </button>
                              )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="policy" style={{ marginTop: 24 }}>
                      <h3>Đăng ký học bù</h3>
                      <p>
                        Chọn buổi muốn nghỉ ở phía trên, sau đó chọn ngày và
                        khung giờ muốn học bù. Yêu cầu cần được chủ vợt duyệt.
                      </p>

                      {makeupBookingId && (
                        <form onSubmit={requestMakeup}>
                          <label>
                            Ngày muốn học bù
                            <input
                              type="date"
                              min={today}
                              required
                              value={makeupDate}
                              onChange={(e) => setMakeupDate(e.target.value)}
                            />
                          </label>

                          <label>
                            Khung giờ muốn học bù
                            <select
                              value={makeupSlot}
                              onChange={(e) => setMakeupSlot(e.target.value)}
                            >
                              {slots.map((slot) => (
                                <option key={slot} value={slot}>
                                  {slot}
                                </option>
                              ))}
                            </select>
                          </label>

                          <button
                            className="submit"
                            type="submit"
                            disabled={busy}
                          >
                            {busy ? "ĐANG GỬI..." : "GỬI YÊU CẦU HỌC BÙ"}
                          </button>
                        </form>
                      )}
                    </div>

                    <div className="policy" style={{ marginTop: 20 }}>
                      <h3>Ngừng thuê</h3>
                      <p>
                        Nếu bạn không muốn thuê tiếp, hãy gửi yêu cầu cho chủ
                        vợt. Các buổi còn lại chỉ được hủy sau khi chủ xác nhận.
                      </p>

                      <button
                        type="button"
                        className="submit"
                        style={{ background: "#a83232" }}
                        disabled={busy}
                        onClick={requestStopRental}
                      >
                        {busy ? "ĐANG GỬI..." : "HỦY THUÊ"}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </section>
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
              <h2>Quản lý thuê vợt</h2>

              <button
                type="button"
                className="main-button"
                onClick={loadAdminData}
                disabled={adminBusy}
              >
                {adminBusy ? "ĐANG TẢI..." : "LÀM MỚI TẤT CẢ"}
              </button>

              {adminMessage && (
                <p className="hint">{adminMessage}</p>
              )}

              <div className="policy" style={{ marginTop: 20 }}>
                <h3>1. Đơn chờ xác nhận thanh toán</h3>
                <p className="hint">
                  Kiểm tra giao dịch MoMo trước khi xác nhận đã nhận tiền.
                </p>

                {pendingOrders.length === 0 ? (
                  <p>Không có đơn chờ thanh toán.</p>
                ) : (
                  pendingOrders.map((order) => (
                    <div
                      className="success"
                      key={order.order_id}
                      style={{ marginBottom: 12 }}
                    >
                      <p>Mã đơn: <b>{order.order_id}</b></p>
                      <p>Khách hàng: <b>{order.customer_name}</b></p>
                      <p>Điện thoại: <b>{order.phone}</b></p>
                      <p>MSSV: <b>{order.student_id}</b></p>
                      <p>Tổng tiền: <b>{money(order.total_amount)}</b></p>

                      <button
                        type="button"
                        className="submit"
                        disabled={adminBusy}
                        onClick={() => adminConfirm(order.order_id)}
                      >
                        XÁC NHẬN ĐÃ NHẬN TIỀN
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="policy" style={{ marginTop: 20 }}>
                <h3>2. Yêu cầu đăng ký học bù</h3>

                {makeupRequests.length === 0 ? (
                  <p>Chưa có yêu cầu học bù.</p>
                ) : (
                  makeupRequests.map((item) => (
                    <div
                      className="success"
                      key={item.request_id}
                      style={{ marginBottom: 12 }}
                    >
                      <p>Khách hàng: <b>{item.customer_name}</b></p>
                      <p>Điện thoại: <b>{item.phone}</b></p>
                      <p>
                        Buổi ban đầu:{" "}
                        <b>
                          {item.original_date} - {item.original_slot}
                        </b>
                      </p>
                      <p>
                        Muốn học bù:{" "}
                        <b>
                          {item.requested_date} - {item.requested_slot}
                        </b>
                      </p>
                      <p>
                        Trạng thái: <b>{item.request_status}</b>
                      </p>

                      {item.request_status === "pending" && (
                        <div className="two">
                          <button
                            type="button"
                            className="submit"
                            disabled={adminBusy}
                            onClick={() =>
                              adminDecideMakeup(item.request_id, true)
                            }
                          >
                            DUYỆT
                          </button>

                          <button
                            type="button"
                            className="main-button"
                            disabled={adminBusy}
                            onClick={() =>
                              adminDecideMakeup(item.request_id, false)
                            }
                          >
                            TỪ CHỐI
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="policy" style={{ marginTop: 20 }}>
                <h3>3. Yêu cầu hủy thuê</h3>

                {stopRequests.length === 0 ? (
                  <p>Chưa có yêu cầu hủy thuê.</p>
                ) : (
                  stopRequests.map((item) => (
                    <div
                      className="success"
                      key={item.request_id}
                      style={{ marginBottom: 12 }}
                    >
                      <p>Khách hàng: <b>{item.customer_name}</b></p>
                      <p>Điện thoại: <b>{item.phone}</b></p>
                      <p>MSSV: <b>{item.student_id}</b></p>
                      <p>Lý do: <b>{item.reason || "Khách muốn ngừng thuê"}</b></p>
                      <p>Tổng tiền đơn: <b>{money(item.total_amount)}</b></p>
                      <p>Trạng thái: <b>{item.request_status}</b></p>

                      {item.request_status === "pending" && (
                        <div className="two">
                          <button
                            type="button"
                            className="submit"
                            disabled={adminBusy}
                            onClick={() =>
                              adminDecideStop(item.request_id, true)
                            }
                          >
                            CHẤP NHẬN HỦY
                          </button>

                          <button
                            type="button"
                            className="main-button"
                            disabled={adminBusy}
                            onClick={() =>
                              adminDecideStop(item.request_id, false)
                            }
                          >
                            TỪ CHỐI
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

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

                <p>Mã đơn đặt chung:</p>
                <p><b>{paymentOrder.id}</b></p>

                {paymentSubmitted ? (
                  <>
                    <h3>Trạng thái: Chờ chủ xác nhận</h3>
                    <p>
                      Bạn đã gửi thông báo chuyển khoản.
                      Chủ vợt sẽ kiểm tra giao dịch trước khi xác nhận đơn.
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
                      Vui lòng chuyển đúng số tiền và ghi đúng nội dung
                      chuyển khoản. Sau khi chuyển tiền, nhấn nút bên dưới.
                    </p>

                    <button
                      type="button"
                      className="submit"
                      disabled={busy}
                      onClick={confirmTransfer}
                    >
                      {busy ? "ĐANG GỬI..." : "TÔI ĐÃ CHUYỂN KHOẢN"}
                    </button>
                  </>
                )}

                <div className="delivery-note">
                  <h3>Hướng dẫn nhận vợt</h3>

                  <p>
                    Nhận vợt ở bàn bác bảo vệ cổng 17.
                    Nếu có thay đổi thời gian học, hay hôm nào không học
                    thì chọn ngày học bù hoặc không trong web trước 1h sáng
                    trước ngày học diễn ra.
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

                <button
                  type="button"
                  className="submit"
                  onClick={() => {
                    setPaymentOrder(null);
                    setPaymentSubmitted(false);
                    setView("schedule");
                  }}
                >
                  XEM THỜI KHÓA BIỂU CỦA TÔI
                </button>

                <p className="hint">
                  Lịch thuê đã được lưu trên thiết bị này. Bạn có thể mở mục
                  Thời khóa biểu ở thanh menu để xem lại.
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
                    <b>1.</b> Nếu người thuê tự ý nghỉ buổi học vì lý do cá
                    nhân, không phải do nhà trường hoặc giảng viên hủy buổi
                    học, tiền thuê của buổi đó sẽ không được hoàn lại.
                  </p>

                  <p>
                    <b>2.</b> Các trường hợp được xem xét hoàn tiền gồm:
                    nhà trường hoặc giảng viên hủy buổi học; chủ vợt có lỗi
                    khiến người thuê không nhận được vợt; người thuê muốn
                    dừng thuê giữa kỳ và thông báo trước ngày diễn ra buổi học.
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
                  Đơn sẽ ở trạng thái chờ thanh toán cho đến khi chủ vợt
                  kiểm tra và xác nhận giao dịch.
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
