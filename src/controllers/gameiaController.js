const db = require('../../config/database');

// دالة مساعدة لحساب الأقساط
const calculateInstallments = (totalAmount, durationMonths, membersCount) => {
  const monthlyPerMember = totalAmount / durationMonths;
  return { monthlyPerMember, totalPerMember: totalAmount };
};

// جلب كل الجمعيات
const getAllGameiaat = async (req, res) => {
  try {
    const { status, type, search, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let where = ['1=1'];
    let params = [];

    if (status) { where.push('g.status = ?'); params.push(status); }
    if (type) { where.push('g.type = ?'); params.push(type); }
    if (search) { where.push('g.name LIKE ?'); params.push(`%${search}%`); }

    // المستخدم العادي يشوف الجمعيات اللي هو عضو فيها بس
    if (req.user.role === 'user') {
      where.push('EXISTS (SELECT 1 FROM memberships m WHERE m.gameia_id = g.id AND m.user_id = ?)');
      params.push(req.user.id);
    }

    const whereStr = where.join(' AND ');

    const [gameiaat] = await db.execute(
      `SELECT g.*,
              u.name AS created_by_name,
              COUNT(DISTINCT m.id) AS members_count,
              SUM(CASE WHEN p.status = 'paid' THEN p.amount_paid ELSE 0 END) AS total_collected
       FROM gameiaat g
       LEFT JOIN users u ON g.created_by = u.id
       LEFT JOIN memberships m ON g.id = m.gameia_id AND m.status != 'left'
       LEFT JOIN payments p ON m.id = p.membership_id
       WHERE ${whereStr}
       GROUP BY g.id
       ORDER BY g.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    const [[{ total }]] = await db.execute(
      `SELECT COUNT(*) as total FROM gameiaat g WHERE ${whereStr}`,
      params
    );

    res.json({
      success: true,
      data: gameiaat,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    console.error('Get gameiaat error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// جلب جمعية واحدة بالتفاصيل الكاملة
const getGameiaById = async (req, res) => {
  try {
    const { id } = req.params;

    const [gameia] = await db.execute(
      `SELECT g.*, u.name AS created_by_name FROM gameiaat g
       LEFT JOIN users u ON g.created_by = u.id
       WHERE g.id = ?`,
      [id]
    );

    if (!gameia.length) {
      return res.status(404).json({ success: false, message: 'الجمعية غير موجودة' });
    }

    // جلب الأعضاء مع حالة مدفوعاتهم
    const [members] = await db.execute(
      `SELECT m.id AS membership_id, m.turn_number, m.turn_month,
              m.amount_due, m.amount_to_receive, m.status AS member_status,
              u.id AS user_id, u.name, u.phone,
              COUNT(p.id) AS total_installments,
              SUM(CASE WHEN p.status = 'paid' THEN p.amount_paid ELSE 0 END) AS paid_amount,
              SUM(CASE WHEN p.status = 'pending' THEN p.amount_paid ELSE 0 END) AS pending_amount
       FROM memberships m
       JOIN users u ON m.user_id = u.id
       LEFT JOIN payments p ON m.id = p.membership_id
       WHERE m.gameia_id = ?
       GROUP BY m.id, u.id
       ORDER BY m.turn_number`,
      [id]
    );

    // للمستخدم العادي - تحقق أنه عضو
    if (req.user.role === 'user') {
      const isMember = members.some(m => m.user_id === req.user.id);
      if (!isMember) {
        return res.status(403).json({ success: false, message: 'ليس لديك صلاحية لعرض هذه الجمعية' });
      }
    }

    res.json({ success: true, data: { ...gameia[0], members } });
  } catch (err) {
    console.error('Get gameia error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// إنشاء جمعية جديدة
const createGameia = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const { name, description, type, total_amount, monthly_amount, duration_months, max_members, start_date, members } = req.body;

    // التحقق من البيانات
    if (!name || !type || !total_amount || !monthly_amount || !duration_months || !start_date) {
      return res.status(400).json({ success: false, message: 'جميع الحقول الأساسية مطلوبة' });
    }

    if (max_members < 2 || max_members > 100) {
      return res.status(400).json({ success: false, message: 'عدد الأعضاء يجب أن يكون بين 2 و 100' });
    }

    if (members && members.length > max_members) {
      return res.status(400).json({ success: false, message: 'عدد الأعضاء أكبر من الحد المسموح' });
    }

    // حساب تاريخ الانتهاء
    const endDate = new Date(start_date);
    endDate.setMonth(endDate.getMonth() + parseInt(duration_months));

    const [result] = await conn.execute(
      `INSERT INTO gameiaat (name, description, type, total_amount, monthly_amount, duration_months, max_members, start_date, end_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, description || null, type, total_amount, monthly_amount, duration_months, max_members, start_date, endDate.toISOString().split('T')[0], req.user.id]
    );

    const gameiaId = result.insertId;

    // إضافة الأعضاء إذا موجودين
    if (members && members.length > 0) {
      for (let i = 0; i < members.length; i++) {
        const member = members[i];
        const turnMonth = new Date(start_date);
        turnMonth.setMonth(turnMonth.getMonth() + i);

        await conn.execute(
          `INSERT INTO memberships (user_id, gameia_id, turn_number, turn_month, amount_due, amount_to_receive)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [member.user_id, gameiaId, i + 1, turnMonth.toISOString().split('T')[0], monthly_amount, total_amount]
        );

        const membershipId = (await conn.execute('SELECT LAST_INSERT_ID() AS id'))[0][0].id;

        // إنشاء سجلات الأقساط لكل الشهور
        for (let m = 0; m < duration_months; m++) {
          const paymentDate = new Date(start_date);
          paymentDate.setMonth(paymentDate.getMonth() + m);
          const monthYear = `${paymentDate.getFullYear()}-${String(paymentDate.getMonth() + 1).padStart(2, '0')}`;

          await conn.execute(
            `INSERT INTO payments (membership_id, month_year, amount_paid, status) VALUES (?, ?, ?, 'pending')`,
            [membershipId, monthYear, monthly_amount]
          );
        }
      }
    }

    await conn.commit();

    res.status(201).json({
      success: true,
      message: 'تم إنشاء الجمعية بنجاح',
      data: { id: gameiaId, name }
    });
  } catch (err) {
    await conn.rollback();
    console.error('Create gameia error:', err);
    res.status(500).json({ success: false, message: 'خطأ في إنشاء الجمعية' });
  } finally {
    conn.release();
  }
};

// إضافة عضو لجمعية موجودة
const addMember = async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const { id } = req.params;
    const { user_id, turn_number } = req.body;

    const [gameia] = await conn.execute('SELECT * FROM gameiaat WHERE id = ?', [id]);
    if (!gameia.length) {
      return res.status(404).json({ success: false, message: 'الجمعية غير موجودة' });
    }

    const g = gameia[0];
    if (g.status !== 'active') {
      return res.status(400).json({ success: false, message: 'الجمعية غير نشطة' });
    }

    // التحقق من عدد الأعضاء
    const [[{ count }]] = await conn.execute(
      "SELECT COUNT(*) as count FROM memberships WHERE gameia_id = ? AND status != 'left'",
      [id]
    );

    if (count >= g.max_members) {
      return res.status(400).json({ success: false, message: 'وصلت الجمعية للحد الأقصى من الأعضاء' });
    }

    // التحقق أن الدور مش محجوز
    const [existingTurn] = await conn.execute(
      'SELECT id FROM memberships WHERE gameia_id = ? AND turn_number = ?',
      [id, turn_number]
    );
    if (existingTurn.length) {
      return res.status(400).json({ success: false, message: 'هذا الدور محجوز بالفعل' });
    }

    const turnMonth = new Date(g.start_date);
    turnMonth.setMonth(turnMonth.getMonth() + (turn_number - 1));

    const [result] = await conn.execute(
      `INSERT INTO memberships (user_id, gameia_id, turn_number, turn_month, amount_due, amount_to_receive)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [user_id, id, turn_number, turnMonth.toISOString().split('T')[0], g.monthly_amount, g.total_amount]
    );

    const membershipId = result.insertId;

    // إنشاء سجلات الأقساط من الشهر الحالي
    const today = new Date();
    for (let m = 0; m < g.duration_months; m++) {
      const paymentDate = new Date(g.start_date);
      paymentDate.setMonth(paymentDate.getMonth() + m);
      const monthYear = `${paymentDate.getFullYear()}-${String(paymentDate.getMonth() + 1).padStart(2, '0')}`;
      const status = paymentDate < today ? 'late' : 'pending';

      await conn.execute(
        `INSERT INTO payments (membership_id, month_year, amount_paid, status) VALUES (?, ?, ?, ?)`,
        [membershipId, monthYear, g.monthly_amount, status]
      );
    }

    await conn.commit();
    res.status(201).json({ success: true, message: 'تم إضافة العضو بنجاح' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'المستخدم عضو بالفعل في هذه الجمعية' });
    }
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  } finally {
    conn.release();
  }
};

// تعديل جمعية
const updateGameia = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, status } = req.body;

    const [existing] = await db.execute('SELECT id FROM gameiaat WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'الجمعية غير موجودة' });
    }

    const updates = [];
    const params = [];
    if (name) { updates.push('name = ?'); params.push(name); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (!updates.length) {
      return res.status(400).json({ success: false, message: 'لا توجد بيانات للتعديل' });
    }

    params.push(id);
    await db.execute(`UPDATE gameiaat SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ success: true, message: 'تم تعديل الجمعية بنجاح' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// حذف جمعية
const deleteGameia = async (req, res) => {
  try {
    const { id } = req.params;
    // تغيير الحالة لـ cancelled بدلاً من حذف فعلي
    await db.execute("UPDATE gameiaat SET status = 'cancelled' WHERE id = ?", [id]);
    res.json({ success: true, message: 'تم إلغاء الجمعية' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// الأدوار المتاحة في جمعية (الشهور الفارغة)
const getAvailableTurns = async (req, res) => {
  try {
    const { id } = req.params;
    const [gameia] = await db.execute('SELECT * FROM gameiaat WHERE id = ?', [id]);
    if (!gameia.length) {
      return res.status(404).json({ success: false, message: 'الجمعية غير موجودة' });
    }

    const g = gameia[0];
    const [takenTurns] = await db.execute(
      "SELECT turn_number FROM memberships WHERE gameia_id = ? AND status != 'left'",
      [id]
    );
    const taken = takenTurns.map(t => t.turn_number);

    const available = [];
    for (let i = 1; i <= g.duration_months; i++) {
      if (!taken.includes(i)) {
        const turnDate = new Date(g.start_date);
        turnDate.setMonth(turnDate.getMonth() + (i - 1));
        available.push({
          turn_number: i,
          month: turnDate.toISOString().split('T')[0],
          label: turnDate.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
        });
      }
    }

    res.json({ success: true, data: available });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

module.exports = { getAllGameiaat, getGameiaById, createGameia, addMember, updateGameia, deleteGameia, getAvailableTurns };
