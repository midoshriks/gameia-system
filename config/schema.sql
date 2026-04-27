-- =============================================
-- نظام إدارة الجمعيات - MySQL Schema
-- =============================================

CREATE DATABASE IF NOT EXISTS gameia_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gameia_db;

-- =============================================
-- جدول المستخدمين
-- =============================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password VARCHAR(255) NOT NULL,
    role ENUM('super_admin', 'admin', 'user') DEFAULT 'user',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =============================================
-- جدول الجمعيات
-- =============================================
CREATE TABLE IF NOT EXISTS gameiaat (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    type ENUM('traditional', 'installment') NOT NULL DEFAULT 'traditional',
    -- النوع التقليدي: كل شهر واحد بياخد المبلغ كامل
    -- التقسيط: أقساط شهرية وكل فترة واحد بياخد
    total_amount DECIMAL(12,2) NOT NULL,
    monthly_amount DECIMAL(12,2) NOT NULL,
    duration_months INT NOT NULL,           -- عدد الشهور
    max_members INT NOT NULL DEFAULT 10,    -- من 2 لـ 100
    start_date DATE NOT NULL,
    end_date DATE,
    status ENUM('active', 'completed', 'cancelled') DEFAULT 'active',
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- =============================================
-- جدول الاشتراكات (عضوية كل مستخدم في جمعية)
-- =============================================
CREATE TABLE IF NOT EXISTS memberships (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    gameia_id INT NOT NULL,
    turn_number INT NOT NULL,               -- رقم الدور (الشهر اللي هياخد فيه)
    turn_month DATE,                        -- تاريخ الاستحقاق
    amount_due DECIMAL(12,2) NOT NULL,      -- المبلغ المستحق عليه شهرياً
    amount_to_receive DECIMAL(12,2) NOT NULL, -- المبلغ اللي هياخده لما يجي دوره
    status ENUM('active', 'received', 'left') DEFAULT 'active',
    notes TEXT,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_member_gameia (user_id, gameia_id),
    UNIQUE KEY unique_turn_gameia (gameia_id, turn_number),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (gameia_id) REFERENCES gameiaat(id) ON DELETE CASCADE
);

-- =============================================
-- جدول المدفوعات (كل قسط مدفوع)
-- =============================================
CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    membership_id INT NOT NULL,
    month_year VARCHAR(7) NOT NULL,         -- مثال: 2024-01
    amount_paid DECIMAL(12,2) NOT NULL,
    paid_date DATE,
    status ENUM('pending', 'paid', 'late', 'waived') DEFAULT 'pending',
    collected_by INT,                       -- الأدمن اللي قبض
    collected_at TIMESTAMP NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_payment (membership_id, month_year),
    FOREIGN KEY (membership_id) REFERENCES memberships(id) ON DELETE CASCADE,
    FOREIGN KEY (collected_by) REFERENCES users(id)
);

-- =============================================
-- جدول سجل القبض (للأدمن — من قبض ومتى)
-- =============================================
CREATE TABLE IF NOT EXISTS collection_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    payment_id INT NOT NULL,
    action ENUM('collected', 'reversed', 'waived') NOT NULL,
    performed_by INT NOT NULL,
    performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    note TEXT,
    FOREIGN KEY (payment_id) REFERENCES payments(id),
    FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- =============================================
-- إضافة أدمن افتراضي (password: Admin@123)
-- =============================================
INSERT INTO users (name, email, phone, password, role) VALUES
('Super Admin', 'admin@gameia.com', '01000000000',
 '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
 'super_admin')
ON DUPLICATE KEY UPDATE id=id;

-- =============================================
-- Views مفيدة
-- =============================================

-- ملخص حالة كل عضو في الجمعية
CREATE OR REPLACE VIEW v_member_summary AS
SELECT
    m.id AS membership_id,
    u.id AS user_id,
    u.name AS user_name,
    u.phone,
    g.id AS gameia_id,
    g.name AS gameia_name,
    g.type AS gameia_type,
    m.turn_number,
    m.turn_month,
    m.amount_due AS monthly_payment,
    m.amount_to_receive,
    m.status AS member_status,
    COUNT(p.id) AS total_months,
    SUM(CASE WHEN p.status = 'paid' THEN p.amount_paid ELSE 0 END) AS total_paid,
    SUM(CASE WHEN p.status = 'pending' THEN p.amount_paid ELSE 0 END) AS total_pending,
    SUM(CASE WHEN p.status = 'late' THEN p.amount_paid ELSE 0 END) AS total_late
FROM memberships m
JOIN users u ON m.user_id = u.id
JOIN gameiaat g ON m.gameia_id = g.id
LEFT JOIN payments p ON p.membership_id = m.id
GROUP BY m.id, u.id, g.id;

-- تفاصيل كل قسط مع حالته
CREATE OR REPLACE VIEW v_payment_details AS
SELECT
    p.id AS payment_id,
    p.month_year,
    p.amount_paid,
    p.paid_date,
    p.status,
    p.notes,
    u.name AS member_name,
    u.phone AS member_phone,
    g.name AS gameia_name,
    m.turn_number,
    m.amount_due,
    collector.name AS collected_by_name,
    p.collected_at
FROM payments p
JOIN memberships m ON p.membership_id = m.id
JOIN users u ON m.user_id = u.id
JOIN gameiaat g ON m.gameia_id = g.id
LEFT JOIN users collector ON p.collected_by = collector.id;
