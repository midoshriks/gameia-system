const db = require('../../config/database');

// جلب أقساط عضو معين
const getMemberPayments = async (req, res) => {
  try {
    const { membership_id } = req.params;

    // التحقق من الصلاحية
    const [membership] = await db.execute(
      'SELECT m.*, u.name FROM memberships m JOIN users u ON m.user_id = u.id WHERE m.id = ?',
      [membership_id]
    );

    if (!membership.length) {
      return res.status(404).json({ success: false, message: 'العضوية غير موجودة' });
    }

    // المستخدم العادي يشوف أقساطه بس
    if (req.user.role === 'user' && membership[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'غير مصرح' });
    }

    const [payments] = await db.execute(
      `SELECT p.*, u.name AS collected_by_name
       FROM payments p
       LEFT JOIN users u ON p.collected_by = u.id
       WHERE p.membership_id = ?
       ORDER BY p.month_year`,
      [membership_id]
    );

    // حساب الملخص
    const summary = {
      total_months: payments.length,
      paid: payments.filter(p => p.status === 'paid').length,
      pending: payments.filter(p => p.status === 'pending').length,
      late: payments.filter(p => p.status === 'late').length,
      total_paid_amount: payments.filter(p => p.status === 'paid').reduce((s, p) => s + parseFloat(p.amount_paid), 0),
      total_remaining: payments.filter(p => ['pending', 'late'].includes(p.status)).reduce((s, p) => s + parseFloat(p.amount_paid), 0)
    };

    res.json({ success: true, data: { membership: membership[0], payments, summary } });
  } catch (err) {
    console.error('Get payments error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// تسجيل قبض (الأدمن يقبض من عضو)
const collectPayment = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { payment_id } = req.params;
    const { notes } = req.body;

    const [payment] = await conn.execute(
      `SELECT p.*, m.user_id, m.gameia_id FROM payments p
       JOIN memberships m ON p.membership_id = m.id
       WHERE p.id = ?`,
      [payment_id]
    );

    if (!payment.length) {
      return res.status(404).json({ success: false, message: 'القسط غير موجود' });
    }

    if (payment[0].status === 'paid') {
      return res.status(400).json({ success: false, message: 'هذا القسط مدفوع بالفعل' });
    }

    const today = new Date().toISOString().split('T')[0];

    await conn.execute(
      `UPDATE payments SET status = 'paid', paid_date = ?, collected_by = ?, collected_at = NOW(), notes = ?
       WHERE id = ?`,
      [today, req.user.id, notes || null, payment_id]
    );

    // سجل القبض
    await conn.execute(
      `INSERT INTO collection_log (payment_id, action, performed_by, note) VALUES (?, 'collected', ?, ?)`,
      [payment_id, req.user.id, notes || null]
    );

    await conn.commit();
    res.json({ success: true, message: 'تم تسجيل القبض بنجاح' });
  } catch (err) {
    await conn.rollback();
    console.error('Collect payment error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  } finally {
    conn.release();
  }
};

// تسجيل قبض متعدد (قبض أكثر من قسط دفعة واحدة)
const collectMultiplePayments = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { payment_ids, notes } = req.body;

    if (!payment_ids || !payment_ids.length) {
      return res.status(400).json({ success: false, message: 'يجب تحديد أقساط للقبض' });
    }

    const today = new Date().toISOString().split('T')[0];
    let collected = 0;

    for (const pid of payment_ids) {
      const [payment] = await conn.execute(
        "SELECT id, status FROM payments WHERE id = ? AND status != 'paid'",
        [pid]
      );

      if (payment.length) {
        await conn.execute(
          `UPDATE payments SET status = 'paid', paid_date = ?, collected_by = ?, collected_at = NOW(), notes = ?
           WHERE id = ?`,
          [today, req.user.id, notes || null, pid]
        );

        await conn.execute(
          `INSERT INTO collection_log (payment_id, action, performed_by, note) VALUES (?, 'collected', ?, ?)`,
          [pid, req.user.id, notes || null]
        );

        collected++;
      }
    }

    await conn.commit();
    res.json({ success: true, message: `تم قبض ${collected} قسط بنجاح` });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  } finally {
    conn.release();
  }
};

// إلغاء قبض (عكس عملية القبض)
const reversePayment = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { payment_id } = req.params;
    const { reason } = req.body;

    const [payment] = await conn.execute(
      "SELECT * FROM payments WHERE id = ? AND status = 'paid'",
      [payment_id]
    );

    if (!payment.length) {
      return res.status(400).json({ success: false, message: 'القسط غير مدفوع أو غير موجود' });
    }

    await conn.execute(
      "UPDATE payments SET status = 'pending', paid_date = NULL, collected_by = NULL, collected_at = NULL WHERE id = ?",
      [payment_id]
    );

    await conn.execute(
      `INSERT INTO collection_log (payment_id, action, performed_by, note) VALUES (?, 'reversed', ?, ?)`,
      [payment_id, req.user.id, reason || 'إلغاء قبض']
    );

    await conn.commit();
    res.json({ success: true, message: 'تم إلغاء القبض بنجاح' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  } finally {
    conn.release();
  }
};

// كشف حساب جمعية كامل
const getGameiaStatement = async (req, res) => {
  try {
    const { gameia_id } = req.params;
    const { month_year } = req.query;

    let whereClause = 'm.gameia_id = ?';
    let params = [gameia_id];

    if (month_year) {
      whereClause += ' AND p.month_year = ?';
      params.push(month_year);
    }

    const [statement] = await db.execute(
      `SELECT u.name, u.phone, m.turn_number, m.turn_month, m.amount_due,
              p.month_year, p.amount_paid, p.status, p.paid_date, p.collected_at,
              collector.name AS collected_by
       FROM memberships m
       JOIN users u ON m.user_id = u.id
       LEFT JOIN payments p ON m.id = p.membership_id
       LEFT JOIN users collector ON p.collected_by = collector.id
       WHERE ${whereClause}
       ORDER BY m.turn_number, p.month_year`,
      params
    );

    // ملخص مالي
    const [[summary]] = await db.execute(
      `SELECT
         SUM(CASE WHEN p.status = 'paid' THEN p.amount_paid ELSE 0 END) AS total_collected,
         SUM(CASE WHEN p.status = 'pending' THEN p.amount_paid ELSE 0 END) AS total_pending,
         SUM(CASE WHEN p.status = 'late' THEN p.amount_paid ELSE 0 END) AS total_late,
         COUNT(CASE WHEN p.status = 'paid' THEN 1 END) AS paid_count,
         COUNT(CASE WHEN p.status != 'paid' THEN 1 END) AS unpaid_count
       FROM memberships m
       JOIN payments p ON m.id = p.membership_id
       WHERE m.gameia_id = ?`,
      [gameia_id]
    );

    res.json({ success: true, data: { statement, summary } });
  } catch (err) {
    console.error('Statement error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// الأقساط المتأخرة
const getLatePayments = async (req, res) => {
  try {
    const currentMonth = new Date().toISOString().slice(0, 7);

    const [latePayments] = await db.execute(
      `SELECT p.id, p.month_year, p.amount_paid, p.status,
              u.name, u.phone,
              g.name AS gameia_name, g.id AS gameia_id,
              m.turn_number
       FROM payments p
       JOIN memberships m ON p.membership_id = m.id
       JOIN users u ON m.user_id = u.id
       JOIN gameiaat g ON m.gameia_id = g.id
       WHERE p.status IN ('pending', 'late')
         AND p.month_year <= ?
         AND g.status = 'active'
       ORDER BY p.month_year, g.name, u.name`,
      [currentMonth]
    );

    res.json({ success: true, data: latePayments, count: latePayments.length });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// لوحة التحكم - إحصائيات عامة
const getDashboardStats = async (req, res) => {
  try {
    const [[stats]] = await db.execute(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE is_active = TRUE AND role = 'user') AS total_users,
        (SELECT COUNT(*) FROM gameiaat WHERE status = 'active') AS active_gameiaat,
        (SELECT SUM(amount_paid) FROM payments WHERE status = 'paid') AS total_collected,
        (SELECT SUM(amount_paid) FROM payments WHERE status IN ('pending','late') AND month_year <= DATE_FORMAT(NOW(), '%Y-%m')) AS total_pending
    `);

    const [recentPayments] = await db.execute(
      `SELECT p.paid_date, p.amount_paid, u.name, g.name AS gameia_name
       FROM payments p
       JOIN memberships m ON p.membership_id = m.id
       JOIN users u ON m.user_id = u.id
       JOIN gameiaat g ON m.gameia_id = g.id
       WHERE p.status = 'paid'
       ORDER BY p.collected_at DESC
       LIMIT 5`
    );

    res.json({ success: true, data: { stats, recentPayments } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

module.exports = {
  getMemberPayments, collectPayment, collectMultiplePayments,
  reversePayment, getGameiaStatement, getLatePayments, getDashboardStats
};
