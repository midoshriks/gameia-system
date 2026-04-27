const jwt = require('jsonwebtoken');
const db = require('../../config/database');

// التحقق من صحة الـ token
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ success: false, message: 'يجب تسجيل الدخول أولاً' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // التحقق من وجود المستخدم ونشاطه
    const [rows] = await db.execute(
      'SELECT id, name, email, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (!rows.length || !rows[0].is_active) {
      return res.status(401).json({ success: false, message: 'الحساب غير موجود أو معطل' });
    }

    req.user = rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'انتهت صلاحية الجلسة، سجل الدخول مرة أخرى' });
    }
    return res.status(401).json({ success: false, message: 'token غير صالح' });
  }
};

// التحقق من الأدوار
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'غير مصرح' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية للوصول لهذا المورد' });
    }
    next();
  };
};

// اختصارات
const isAdmin = authorize('admin', 'super_admin');
const isSuperAdmin = authorize('super_admin');
const isUser = authorize('user', 'admin', 'super_admin');

module.exports = { authenticate, authorize, isAdmin, isSuperAdmin, isUser };
