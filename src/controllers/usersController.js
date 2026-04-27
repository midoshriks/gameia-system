const bcrypt = require('bcryptjs');
const db = require('../../config/database');

// جلب كل المستخدمين
const getAllUsers = async (req, res) => {
  try {
    const { search, role, is_active, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let where = ['1=1'];
    let params = [];

    if (search) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (role) { where.push('u.role = ?'); params.push(role); }
    if (is_active !== undefined) { where.push('u.is_active = ?'); params.push(is_active === 'true' ? 1 : 0); }

    // super_admin لا يظهر للأدمن العادي
    if (req.user.role === 'admin') {
      where.push("u.role != 'super_admin'");
    }

    const whereStr = where.join(' AND ');

    const [users] = await db.execute(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
              COUNT(DISTINCT m.gameia_id) AS gameiaat_count
       FROM users u
       LEFT JOIN memberships m ON u.id = m.user_id AND m.status = 'active'
       WHERE ${whereStr}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    const [[{ total }]] = await db.execute(
      `SELECT COUNT(*) as total FROM users u WHERE ${whereStr}`,
      params
    );

    res.json({
      success: true,
      data: users,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// إضافة مستخدم جديد
const createUser = async (req, res) => {
  try {
    const { name, email, phone, password, role = 'user' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'الاسم والبريد وكلمة المرور مطلوبة' });
    }

    // الأدمن العادي لا يستطيع إنشاء super_admin
    if (role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية لإنشاء super admin' });
    }

    const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing.length) {
      return res.status(400).json({ success: false, message: 'البريد الإلكتروني مستخدم بالفعل' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.execute(
      'INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), email.toLowerCase().trim(), phone || null, hashedPassword, role]
    );

    res.status(201).json({
      success: true,
      message: 'تم إنشاء المستخدم بنجاح',
      data: { id: result.insertId, name, email, role }
    });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// تعديل مستخدم
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, role, is_active } = req.body;

    const [existing] = await db.execute('SELECT * FROM users WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
    }

    // حماية super_admin من التعديل
    if (existing[0].role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'لا يمكن تعديل هذا المستخدم' });
    }

    const updates = [];
    const params = [];
    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone); }
    if (role && req.user.role === 'super_admin') { updates.push('role = ?'); params.push(role); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (!updates.length) {
      return res.status(400).json({ success: false, message: 'لا توجد بيانات للتعديل' });
    }

    params.push(id);
    await db.execute(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ success: true, message: 'تم تعديل المستخدم بنجاح' });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// إعادة تعيين كلمة المرور
const resetPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id]);

    res.json({ success: true, message: 'تم إعادة تعيين كلمة المرور بنجاح' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

// حذف مستخدم
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'لا يمكنك حذف حسابك الخاص' });
    }

    const [existing] = await db.execute('SELECT role FROM users WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
    }

    if (existing[0].role === 'super_admin') {
      return res.status(403).json({ success: false, message: 'لا يمكن حذف super admin' });
    }

    // تعطيل بدلاً من حذف فعلي للحفاظ على التاريخ
    await db.execute('UPDATE users SET is_active = FALSE WHERE id = ?', [id]);
    res.json({ success: true, message: 'تم تعطيل المستخدم بنجاح' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'خطأ في الخادم' });
  }
};

module.exports = { getAllUsers, createUser, updateUser, resetPassword, deleteUser };
