# نظام إدارة الجمعيات 🏦

نظام متكامل لإدارة الجمعيات المالية بواجهتين منفصلتين للأدمن والمستخدم.

## 🚀 التشغيل السريع

### المتطلبات
- Node.js 18+
- MySQL 8+

### الخطوات

**1. إعداد قاعدة البيانات:**
```bash
mysql -u root -p < config/schema.sql
```

**2. إعداد الإعدادات:**
```bash
cp .env.example .env
# عدّل الملف بإعدادات قاعدة بياناتك
```

**3. تثبيت المكتبات:**
```bash
npm install
```

**4. التشغيل:**
```bash
# تطوير
npm run dev

# إنتاج
npm start
```

## 🔗 الروابط
| الصفحة | الرابط |
|--------|--------|
| لوحة الأدمن | http://localhost:3000/admin |
| لوحة المستخدم | http://localhost:3000/user |
| API | http://localhost:3000/api |

## 👤 بيانات الدخول الافتراضية
- **الأدمن:** admin@gameia.com / Admin@123

## 📋 API Endpoints

### Auth
- `POST /api/auth/login` — تسجيل الدخول
- `GET /api/auth/profile` — بيانات المستخدم الحالي
- `PUT /api/auth/change-password` — تغيير كلمة المرور

### Users (أدمن)
- `GET /api/users` — كل المستخدمين
- `POST /api/users` — إضافة مستخدم
- `PUT /api/users/:id` — تعديل مستخدم
- `PUT /api/users/:id/reset-password` — إعادة تعيين كلمة المرور
- `DELETE /api/users/:id` — تعطيل مستخدم

### Gameiaat
- `GET /api/gameiaat` — قائمة الجمعيات
- `GET /api/gameiaat/:id` — تفاصيل جمعية
- `POST /api/gameiaat` — إنشاء جمعية (أدمن)
- `POST /api/gameiaat/:id/members` — إضافة عضو (أدمن)
- `PUT /api/gameiaat/:id` — تعديل جمعية (أدمن)
- `GET /api/gameiaat/:id/available-turns` — الأدوار المتاحة

### Payments
- `GET /api/payments/dashboard` — إحصائيات لوحة التحكم
- `GET /api/payments/late` — المتأخرات (أدمن)
- `GET /api/payments/statement/:gameia_id` — كشف حساب الجمعية (أدمن)
- `GET /api/payments/member/:membership_id` — أقساط عضو
- `PUT /api/payments/collect/:payment_id` — قبض قسط (أدمن)
- `PUT /api/payments/collect-multiple` — قبض متعدد (أدمن)
- `PUT /api/payments/reverse/:payment_id` — إلغاء قبض (أدمن)

## ☁️ النشر على Railway (مجاناً)

### الخطوات:
1. سجّل في [railway.app](https://railway.app)
2. أنشئ New Project → Deploy from GitHub repo
3. أضف MySQL service من Railway
4. أضف Environment Variables:
   ```
   DB_HOST=<from railway mysql>
   DB_PORT=3306
   DB_USER=<from railway mysql>
   DB_PASSWORD=<from railway mysql>
   DB_NAME=gameia_db
   JWT_SECRET=<random string>
   PORT=3000
   ```
5. في الـ MySQL service، شغّل الـ schema:
   ```
   mysql -h <host> -P <port> -u <user> -p gameia_db < config/schema.sql
   ```
6. الموقع سيكون متاح على رابط Railway تلقائياً!

### بدائل مجانية:
- **Render.com** — Web Service + MySQL (مجاني)
- **Fly.io** — Node.js + PlanetScale (MySQL)
- **Heroku** — (بالمدفوع الآن)

## 📱 المرحلة الثانية — Flutter App
- هنبني REST API كامل مع Swagger docs
- Flutter app مع:
  - تسجيل دخول
  - واجهة المستخدم
  - إشعارات الأقساط المستحقة
  - واجهة أدمن للموبايل

## 🔒 الأمان
- JWT Authentication (7 أيام)
- Password Hashing (bcrypt)
- Role-based Authorization
- SQL Injection Prevention (prepared statements)

## 📊 هيكل قاعدة البيانات
| الجدول | الغرض |
|--------|--------|
| users | المستخدمين والأدمن |
| gameiaat | الجمعيات |
| memberships | اشتراكات الأعضاء في الجمعيات |
| payments | سجل كل الأقساط |
| collection_log | سجل عمليات القبض |
