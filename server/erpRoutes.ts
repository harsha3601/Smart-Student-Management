import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import {
  computeGrade,
  hashPassword,
  requireAuth,
  requireRole,
  signToken,
  verifyPassword,
  type AuthedRequest,
} from './erpAuth.ts';
import {
  calculateAttendancePct,
  calculateSgpa,
  db,
  findUserByIdentifier,
  generateOtp,
  getUserById,
  resetDemoRoleUser,
  toPublicUser,
  verifyOtp,
} from './erpStore.ts';
import type { ErpRole, ServiceRequest } from './erpTypes.ts';

export const erpRouter = express.Router();

// Small helper to safely validate URL strings (blocks javascript:/data: except safe image data URLs)
function sanitizeAvatarUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length < 350_000) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

function csvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getCurrentWeekdayName(): 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' {
  const days = ['Monday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
  return days[new Date().getDay()] ?? 'Monday';
}

// ==========================================
// 1. PUBLIC CONFIG & AUTHENTICATION
// ==========================================

erpRouter.get('/config', (_req: Request, res: Response) => {
  res.json({
    config: db.config,
    departments: db.departments.map((d) => ({ id: d.id, code: d.code, name: d.name })),
  });
});

// Demo quick sign-in for testing Student, Faculty, or Admin experiences
erpRouter.post('/auth/demo-login', (req: Request, res: Response) => {
  const { role } = req.body as { role?: ErpRole };
  const targetRole: ErpRole = role === 'faculty' || role === 'admin' ? role : 'student';
  const user = resetDemoRoleUser(targetRole);
  if (!user) {
    return res.status(404).json({ error: 'Demo account is unavailable.' });
  }
  const token = signToken({ sub: user.id, role: user.role });
  return res.json({ token, user: toPublicUser(user) });
});

// Standard login by University ID, Email, or Mobile Number
erpRouter.post('/auth/login', (req: Request, res: Response) => {
  const { identifier, password } = req.body as { identifier?: string; password?: string };
  if (!identifier?.trim() || !password) {
    return res.status(400).json({ error: 'Enter your University ID/email/mobile and password.' });
  }
  const user = findUserByIdentifier(identifier);
  if (!user || !user.active) {
    return res.status(401).json({ error: 'Invalid credentials. Please check your account details.' });
  }
  if (!user.passwordHash) {
    return res.status(400).json({
      error:
        'This demo account does not have a custom password set yet. Use "Demo Sign-In" below or reset your password via OTP.',
    });
  }
  if (!verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect password. Try again or use OTP recovery.' });
  }
  const token = signToken({ sub: user.id, role: user.role });
  return res.json({ token, user: toPublicUser(user) });
});

// Send OTP (for Registration, OTP Login, or Password Reset)
erpRouter.post('/auth/otp/send', (req: Request, res: Response) => {
  const { identifier, purpose } = req.body as { identifier?: string; purpose?: 'login' | 'reset' | 'register' };
  const cleanId = identifier?.trim() ?? '';
  if (!cleanId) {
    return res.status(400).json({ error: 'Provide your University ID, email, or mobile number.' });
  }

  let targetUserId: string | undefined;
  if (purpose === 'login' || purpose === 'reset') {
    const user = findUserByIdentifier(cleanId);
    if (!user) {
      return res.status(404).json({ error: 'No university account matches that ID, email, or mobile.' });
    }
    targetUserId = user.id;
  }

  const code = generateOtp(cleanId, targetUserId);
  // Since no SMS/email gateway is wired in preview, return the sandbox verification code explicitly labeled for testing.
  return res.json({
    sent: true,
    expiresInSeconds: 300,
    demoOtp: code,
    message: `Verification code generated for ${cleanId}.`,
  });
});

// Verify OTP and either log in directly or verify registration
erpRouter.post('/auth/otp/verify', (req: Request, res: Response) => {
  const { identifier, code } = req.body as { identifier?: string; code?: string };
  if (!identifier?.trim() || !code?.trim()) {
    return res.status(400).json({ error: 'Identifier and 6-digit OTP code are required.' });
  }
  const check = verifyOtp(identifier.trim(), code.trim());
  if (!check.ok) {
    return res.status(400).json({ error: 'Invalid or expired OTP code. Please request a new code.' });
  }
  const user = check.targetUserId ? getUserById(check.targetUserId) : findUserByIdentifier(identifier);
  if (!user) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  const token = signToken({ sub: user.id, role: user.role });
  return res.json({ token, user: toPublicUser(user) });
});

// Reset password after OTP verification
erpRouter.post('/auth/reset-password', (req: Request, res: Response) => {
  const { identifier, code, newPassword } = req.body as {
    identifier?: string;
    code?: string;
    newPassword?: string;
  };
  if (!identifier?.trim() || !code?.trim() || !newPassword || newPassword.length < 6) {
    return res.status(400).json({
      error: 'Provide your identifier, 6-digit OTP, and a new password of at least 6 characters.',
    });
  }
  const check = verifyOtp(identifier.trim(), code.trim());
  if (!check.ok || !check.targetUserId) {
    return res.status(400).json({ error: 'Invalid or expired OTP code.' });
  }
  const user = getUserById(check.targetUserId);
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  user.passwordHash = hashPassword(newPassword);
  const token = signToken({ sub: user.id, role: user.role });
  return res.json({ token, user: toPublicUser(user), message: 'Password updated successfully.' });
});

// Student / Faculty self-registration (public signup defaults to student unless requesting faculty review)
erpRouter.post('/auth/register', (req: Request, res: Response) => {
  const { name, universityId, email, phone, password, departmentId, semester, role } = req.body as {
    name?: string;
    universityId?: string;
    email?: string;
    phone?: string;
    password?: string;
    departmentId?: string;
    semester?: number;
    role?: 'student' | 'faculty';
  };

  if (!name?.trim() || !universityId?.trim() || !email?.trim() || !phone?.trim() || !password) {
    return res.status(400).json({ error: 'All registration fields are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (findUserByIdentifier(email) || findUserByIdentifier(universityId)) {
    return res.status(409).json({ error: 'An account with this University ID or email already exists.' });
  }

  const safeRole: ErpRole = role === 'faculty' ? 'faculty' : 'student';
  const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const newUser = {
    id,
    universityId: universityId.trim().toUpperCase(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    role: safeRole,
    departmentId: db.departments.some((d) => d.id === departmentId) ? (departmentId as string) : 'dept-cs',
    program: safeRole === 'student' ? 'B.Tech Undergraduate Program' : undefined,
    semester: safeRole === 'student' ? Math.min(8, Math.max(1, Number(semester) || 1)) : undefined,
    section: safeRole === 'student' ? 'A' : undefined,
    designation: safeRole === 'faculty' ? 'Assistant Professor' : undefined,
    passwordHash: hashPassword(password),
    biometricEnabled: false,
    notificationsEnabled: true,
    active: true,
    assignedSubjectIds: safeRole === 'faculty' ? [] : undefined,
    permissions: safeRole === 'faculty' ? ['attendance.mark', 'assignments.create'] : undefined,
    seatNumber: safeRole === 'student' ? `MU-2026-${universityId.trim().slice(-3).toUpperCase()}` : undefined,
    examCenter: safeRole === 'student' ? 'Academic Block A — Hall 101' : undefined,
  };

  db.users.push(newUser);
  if (safeRole === 'student') {
    db.fees.push({
      id: `fee-${crypto.randomUUID().slice(0, 8)}`,
      studentId: id,
      category: 'Tuition',
      title: `Semester ${newUser.semester} Tuition Fee`,
      semester: newUser.semester ?? 1,
      amount: 42500,
      dueDate: '2027-01-20',
      status: 'Pending',
    });
  }

  const token = signToken({ sub: newUser.id, role: newUser.role });
  return res.status(201).json({ token, user: toPublicUser(newUser) });
});

// Biometric login (for enabled user account ID)
erpRouter.post('/auth/biometric-login', (req: Request, res: Response) => {
  const { role } = req.body as { role?: ErpRole };
  const targetRole: ErpRole = role === 'faculty' || role === 'admin' ? role : 'student';
  const user = db.users.find((u) => u.role === targetRole && u.biometricEnabled && u.active);
  if (!user) {
    return res.status(400).json({ error: 'Biometric sign-in is not enabled on this account yet.' });
  }
  const token = signToken({ sub: user.id, role: user.role });
  return res.json({ token, user: toPublicUser(user) });
});

// Authenticated session profile & updates
erpRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: req.authUser, config: db.config });
});

erpRouter.patch('/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = getUserById(req.authUser!.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { name, phone, address, bloodGroup, biometricEnabled, notificationsEnabled, avatarUrl } =
    req.body as {
      name?: string;
      phone?: string;
      address?: string;
      bloodGroup?: string;
      biometricEnabled?: boolean;
      notificationsEnabled?: boolean;
      avatarUrl?: string;
    };

  if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim().slice(0, 80);
  if (typeof phone === 'string' && phone.trim().length >= 7) user.phone = phone.trim().slice(0, 20);
  if (typeof address === 'string') user.address = address.trim().slice(0, 200);
  if (typeof bloodGroup === 'string') user.bloodGroup = bloodGroup.trim().slice(0, 8);
  if (typeof biometricEnabled === 'boolean') user.biometricEnabled = biometricEnabled;
  if (typeof notificationsEnabled === 'boolean') user.notificationsEnabled = notificationsEnabled;
  if (avatarUrl !== undefined) user.avatarUrl = sanitizeAvatarUrl(avatarUrl);

  return res.json({ user: toPublicUser(user) });
});

erpRouter.post('/auth/change-password', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = getUserById(req.authUser!.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  if (user.passwordHash && (!currentPassword || !verifyPassword(currentPassword, user.passwordHash))) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  user.passwordHash = hashPassword(newPassword);
  return res.json({ ok: true, message: 'Password updated successfully.' });
});

// ==========================================
// 2. DASHBOARD SUMMARY
// ==========================================

erpRouter.get('/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const today = getCurrentWeekdayName();
  const unreadCount = db.notifications.filter(
    (n) => (n.targetRole === 'all' || n.targetRole === user.role) && !n.readBy.includes(user.id)
  ).length;
  const recentAnnouncements = db.notifications
    .filter((n) => n.targetRole === 'all' || n.targetRole === user.role)
    .slice(0, 4);

  if (user.role === 'student') {
    const myAttendance = db.attendance.filter((a) => a.studentId === user.id);
    const overallPct = calculateAttendancePct(myAttendance);
    const latestDate = myAttendance.length
      ? myAttendance.map((a) => a.date).sort().slice(-1)[0]
      : '';
    const todayRecs = myAttendance.filter((a) => a.date === latestDate);
    const todayPct = calculateAttendancePct(todayRecs);

    const shortageSubjects = db.subjects
      .map((s) => {
        const recs = myAttendance.filter((a) => a.subjectId === s.id);
        return { code: s.code, name: s.name, pct: calculateAttendancePct(recs), count: recs.length };
      })
      .filter((s) => s.count > 0 && s.pct < db.config.minAttendancePct);

    const myMarks = db.marks.filter((m) => m.studentId === user.id && m.semester === (user.semester ?? 3));
    const allMyMarks = db.marks.filter((m) => m.studentId === user.id);
    const sgpa = calculateSgpa(myMarks, db.subjects);
    const cgpa = calculateSgpa(allMyMarks, db.subjects);

    const todaySchedule = db.timetable
      .filter((t) => t.day === today && t.departmentId === user.departmentId && t.semester === (user.semester ?? 3))
      .map((slot) => ({
        ...slot,
        subjectName: db.subjects.find((s) => s.id === slot.subjectId)?.name ?? '',
        subjectCode: db.subjects.find((s) => s.id === slot.subjectId)?.code ?? '',
        facultyName: db.users.find((u) => u.id === slot.facultyId)?.name ?? '',
      }));

    const pendingFees = db.fees.filter((f) => f.studentId === user.id && f.status === 'Pending');
    const pendingFeeTotal = pendingFees.reduce((sum, f) => sum + f.amount, 0);

    const upcomingAssignments = db.assignments
      .map((a) => {
        const sub = db.submissions.find((s) => s.assignmentId === a.id && s.studentId === user.id);
        return {
          ...a,
          subjectCode: db.subjects.find((s) => s.id === a.subjectId)?.code ?? '',
          submissionStatus: sub?.status ?? 'Pending',
        };
      })
      .slice(0, 4);

    const upcomingExams = db.exams.slice(0, 3).map((ex) => ({
      ...ex,
      subjectCode: db.subjects.find((s) => s.id === ex.subjectId)?.code ?? '',
      subjectName: db.subjects.find((s) => s.id === ex.subjectId)?.name ?? '',
    }));

    return res.json({
      role: 'student',
      todayLabel: today,
      overallAttendancePct: overallPct,
      todayAttendancePct: todayPct,
      shortageSubjects,
      sgpa,
      cgpa,
      pendingFeeTotal,
      pendingFeesCount: pendingFees.length,
      unreadCount,
      todaySchedule,
      upcomingExams,
      latestMarks: myMarks.slice(0, 4).map((m) => ({
        ...m,
        subjectCode: db.subjects.find((s) => s.id === m.subjectId)?.code ?? '',
        subjectName: db.subjects.find((s) => s.id === m.subjectId)?.name ?? '',
      })),
      upcomingAssignments,
      recentAnnouncements,
    });
  }

  if (user.role === 'faculty') {
    const assignedIds = user.assignedSubjectIds ?? [];
    const assignedSubjects = db.subjects.filter((s) => assignedIds.includes(s.id));
    const todaySchedule = db.timetable
      .filter((t) => t.day === today && t.facultyId === user.id)
      .map((slot) => ({
        ...slot,
        subjectName: db.subjects.find((s) => s.id === slot.subjectId)?.name ?? '',
        subjectCode: db.subjects.find((s) => s.id === slot.subjectId)?.code ?? '',
      }));
    const pendingSubmissions = db.submissions.filter(
      (s) =>
        s.status !== 'Graded' &&
        db.assignments.some((a) => a.id === s.assignmentId && assignedIds.includes(a.subjectId))
    ).length;
    const openQueries = db.queries.filter((q) => q.facultyId === user.id && q.status === 'Open').length;

    return res.json({
      role: 'faculty',
      todayLabel: today,
      assignedSubjectsCount: assignedSubjects.length,
      studentsCount: db.users.filter((u) => u.role === 'student').length,
      pendingSubmissions,
      openQueries,
      unreadCount,
      assignedSubjects,
      todaySchedule,
      recentAnnouncements,
    });
  }

  // Admin Dashboard Snapshot
  const students = db.users.filter((u) => u.role === 'student');
  const faculty = db.users.filter((u) => u.role === 'faculty');
  const collectedTotal = db.payments.reduce((sum, p) => sum + p.amount, 0);
  const pendingTotal = db.fees.filter((f) => f.status === 'Pending').reduce((sum, f) => sum + f.amount, 0);
  const openRequests = db.serviceRequests.filter((r) => r.status === 'Submitted' || r.status === 'In Review').length;

  return res.json({
    role: 'admin',
    todayLabel: today,
    studentsCount: students.length,
    facultyCount: faculty.length,
    departmentsCount: db.departments.length,
    subjectsCount: db.subjects.length,
    collectedTotal,
    pendingTotal,
    openRequests,
    unreadCount,
    recentAnnouncements,
  });
});

// ==========================================
// 3. ATTENDANCE MANAGEMENT
// ==========================================

erpRouter.get('/attendance', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  if (user.role === 'student') {
    const records = db.attendance.filter((a) => a.studentId === user.id);
    const overallPct = calculateAttendancePct(records);
    const bySubject = db.subjects.map((s) => {
      const subRecs = records.filter((r) => r.subjectId === s.id);
      return {
        subjectId: s.id,
        code: s.code,
        name: s.name,
        total: subRecs.length,
        present: subRecs.filter((r) => r.status === 'present').length,
        late: subRecs.filter((r) => r.status === 'late').length,
        absent: subRecs.filter((r) => r.status === 'absent').length,
        pct: calculateAttendancePct(subRecs),
        shortage: subRecs.length > 0 && calculateAttendancePct(subRecs) < db.config.minAttendancePct,
      };
    });

    // Monthly summary
    const monthMap = new Map<string, { present: number; total: number }>();
    for (const r of records) {
      const ym = r.date.slice(0, 7);
      const curr = monthMap.get(ym) ?? { present: 0, total: 0 };
      curr.total += 1;
      if (r.status === 'present' || r.status === 'late') curr.present += 1;
      monthMap.set(ym, curr);
    }
    const monthly = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, v]) => ({
        month,
        present: v.present,
        total: v.total,
        pct: Number(((v.present / v.total) * 100).toFixed(1)),
      }));

    const requests = db.serviceRequests.filter(
      (r) => r.userId === user.id && (r.type === 'Attendance Correction' || r.type === 'Medical Leave')
    );

    return res.json({
      overallPct,
      minAttendancePct: db.config.minAttendancePct,
      bySubject,
      monthly,
      history: records
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 40)
        .map((r) => ({
          ...r,
          subjectCode: db.subjects.find((s) => s.id === r.subjectId)?.code ?? '',
          subjectName: db.subjects.find((s) => s.id === r.subjectId)?.name ?? '',
        })),
      requests,
    });
  }

  // Faculty / Admin view: roster + authorized subjects
  const allowedSubjects =
    user.role === 'admin'
      ? db.subjects
      : db.subjects.filter((s) => (user.assignedSubjectIds ?? []).includes(s.id));

  const students = db.users
    .filter((u) => u.role === 'student')
    .map((stu) => {
      const recs = db.attendance.filter((a) => a.studentId === stu.id);
      return {
        id: stu.id,
        universityId: stu.universityId,
        name: stu.name,
        section: stu.section,
        overallPct: calculateAttendancePct(recs),
      };
    });

  return res.json({
    authorizedSubjects: allowedSubjects,
    students,
    minAttendancePct: db.config.minAttendancePct,
    recentLogs: db.attendance
      .filter((a) => allowedSubjects.some((s) => s.id === a.subjectId))
      .slice(-25)
      .reverse()
      .map((r) => ({
        ...r,
        studentName: db.users.find((u) => u.id === r.studentId)?.name ?? '',
        subjectCode: db.subjects.find((s) => s.id === r.subjectId)?.code ?? '',
      })),
  });
});

erpRouter.post('/attendance/mark', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const { subjectId, date, entries, broadcast } = req.body as {
    subjectId?: string;
    date?: string;
    entries?: Array<{ studentId: string; status: 'present' | 'absent' | 'late' }>;
    broadcast?: boolean;
  };

  if (!subjectId || !date || !Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: 'Subject, date, and attendance statuses are required.' });
  }
  if (user.role === 'faculty' && !(user.assignedSubjectIds ?? []).includes(subjectId)) {
    return res.status(403).json({ error: 'You are not assigned to mark attendance for this subject.' });
  }

  for (const item of entries) {
    if (!['present', 'absent', 'late'].includes(item.status)) continue;
    const existing = db.attendance.find(
      (a) => a.studentId === item.studentId && a.subjectId === subjectId && a.date === date
    );
    if (existing) {
      existing.status = item.status;
      existing.markedBy = user.id;
    } else {
      db.attendance.push({
        id: `att-${crypto.randomUUID().slice(0, 8)}`,
        studentId: item.studentId,
        subjectId,
        date,
        status: item.status,
        markedBy: user.id,
      });
    }
  }

  if (broadcast) {
    const sub = db.subjects.find((s) => s.id === subjectId);
    const presentCount = entries.filter((e) => e.status === 'present' || e.status === 'late').length;
    db.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      title: `Attendance Updated: ${sub?.code ?? subjectId}`,
      message: `${user.name} published attendance for ${date} (${presentCount}/${entries.length} present).`,
      category: 'Attendance',
      targetRole: 'student',
      createdBy: user.name,
      createdAt: new Date().toISOString(),
      readBy: [],
    });
  }

  return res.json({ ok: true, updated: entries.length, broadcasted: Boolean(broadcast) });
});

// ==========================================
// 4. ACADEMICS, TIMETABLE, EXAMS, QUIZZES, ASSIGNMENTS
// ==========================================

erpRouter.get('/academics/overview', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const departments = db.departments;
  const subjects = db.subjects.map((s) => ({
    ...s,
    facultyName: db.users.find((u) => u.id === s.facultyId)?.name ?? 'Faculty',
  }));
  const timetable = db.timetable.map((slot) => ({
    ...slot,
    subjectCode: db.subjects.find((s) => s.id === slot.subjectId)?.code ?? '',
    subjectName: db.subjects.find((s) => s.id === slot.subjectId)?.name ?? '',
    facultyName: db.users.find((u) => u.id === slot.facultyId)?.name ?? '',
  }));

  const targetStudentId = user.role === 'student' ? user.id : undefined;
  const myMarks = (targetStudentId ? db.marks.filter((m) => m.studentId === targetStudentId) : db.marks).map(
    (m) => ({
      ...m,
      studentName: db.users.find((u) => u.id === m.studentId)?.name ?? '',
      universityId: db.users.find((u) => u.id === m.studentId)?.universityId ?? '',
      subjectCode: db.subjects.find((s) => s.id === m.subjectId)?.code ?? '',
      subjectName: db.subjects.find((s) => s.id === m.subjectId)?.name ?? '',
      credits: db.subjects.find((s) => s.id === m.subjectId)?.credits ?? 3,
    })
  );

  const sem3Marks = targetStudentId
    ? db.marks.filter((m) => m.studentId === targetStudentId && m.semester === 3)
    : [];
  const allMarksForStudent = targetStudentId ? db.marks.filter((m) => m.studentId === targetStudentId) : [];

  const exams = db.exams.map((ex) => ({
    ...ex,
    subjectCode: db.subjects.find((s) => s.id === ex.subjectId)?.code ?? '',
    subjectName: db.subjects.find((s) => s.id === ex.subjectId)?.name ?? '',
  }));

  const quizzes = db.quizzes.map((q) => {
    const attempt = user.role === 'student'
      ? db.quizAttempts.find((a) => a.quizId === q.id && a.studentId === user.id)
      : undefined;
    return {
      ...q,
      subjectCode: db.subjects.find((s) => s.id === q.subjectId)?.code ?? '',
      // Do not leak correct answers before student submits attempt
      questions:
        user.role === 'student' && !attempt
          ? q.questions.map(({ correctIndex: _c, ...rest }) => rest)
          : q.questions,
      attempt,
    };
  });

  const assignments = db.assignments.map((a) => {
    const mySub = user.role === 'student'
      ? db.submissions.find((s) => s.assignmentId === a.id && s.studentId === user.id)
      : undefined;
    const allSubs =
      user.role === 'faculty' || user.role === 'admin'
        ? db.submissions
            .filter((s) => s.assignmentId === a.id)
            .map((s) => ({
              ...s,
              studentName: db.users.find((u) => u.id === s.studentId)?.name ?? '',
              universityId: db.users.find((u) => u.id === s.studentId)?.universityId ?? '',
            }))
        : [];
    return {
      ...a,
      subjectCode: db.subjects.find((s) => s.id === a.subjectId)?.code ?? '',
      facultyName: db.users.find((u) => u.id === a.facultyId)?.name ?? '',
      mySubmission: mySub,
      submissions: allSubs,
    };
  });

  const queries = db.queries
    .filter((q) =>
      user.role === 'student' ? q.studentId === user.id : user.role === 'faculty' ? q.facultyId === user.id : true
    )
    .map((q) => ({
      ...q,
      studentName: db.users.find((u) => u.id === q.studentId)?.name ?? '',
      facultyName: db.users.find((u) => u.id === q.facultyId)?.name ?? '',
      subjectCode: db.subjects.find((s) => s.id === q.subjectId)?.code ?? '',
    }));

  res.json({
    departments,
    subjects,
    timetable,
    marks: myMarks,
    sgpa: calculateSgpa(sem3Marks, db.subjects),
    cgpa: calculateSgpa(allMarksForStudent, db.subjects),
    exams,
    quizzes,
    assignments,
    queries,
    calendar: db.academicCalendar,
    students:
      user.role !== 'student'
        ? db.users.filter((u) => u.role === 'student').map((u) => ({ id: u.id, name: u.name, universityId: u.universityId }))
        : [],
  });
});

// Faculty: upload study material
erpRouter.post('/academics/materials', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { subjectId, title, type, summary } = req.body as {
    subjectId?: string;
    title?: string;
    type?: 'PDF' | 'Slides' | 'Notes';
    summary?: string;
  };
  const sub = db.subjects.find((s) => s.id === subjectId);
  if (!sub || !title?.trim()) {
    return res.status(400).json({ error: 'Valid subject and material title are required.' });
  }
  if (req.authUser!.role === 'faculty' && !(req.authUser!.assignedSubjectIds ?? []).includes(sub.id)) {
    return res.status(403).json({ error: 'Not authorized for this subject.' });
  }
  const mat = {
    id: `mat-${crypto.randomUUID().slice(0, 8)}`,
    title: title.trim(),
    type: type ?? 'Notes',
    uploadedAt: new Date().toISOString().slice(0, 10),
    summary: summary?.trim() || 'Uploaded study resource.',
  };
  sub.materials.unshift(mat);
  res.status(201).json({ material: mat });
});

// Faculty: enter/update internal marks
erpRouter.post('/academics/marks', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { studentId, subjectId, internal1, internal2, assignment, semesterExam } = req.body as {
    studentId?: string;
    subjectId?: string;
    internal1?: number;
    internal2?: number;
    assignment?: number;
    semesterExam?: number;
  };
  if (!studentId || !subjectId) {
    return res.status(400).json({ error: 'Student and subject are required.' });
  }
  if (req.authUser!.role === 'faculty' && !(req.authUser!.assignedSubjectIds ?? []).includes(subjectId)) {
    return res.status(403).json({ error: 'You can only update marks for assigned subjects.' });
  }
  const i1 = Math.min(20, Math.max(0, Number(internal1) || 0));
  const i2 = Math.min(20, Math.max(0, Number(internal2) || 0));
  const asg = Math.min(10, Math.max(0, Number(assignment) || 0));
  const sem = Math.min(50, Math.max(0, Number(semesterExam) || 0));
  const total = i1 + i2 + asg + sem;
  const { grade, gradePoints } = computeGrade(total);

  let record = db.marks.find((m) => m.studentId === studentId && m.subjectId === subjectId && m.semester === 3);
  if (record) {
    record.internal1 = i1;
    record.internal2 = i2;
    record.assignment = asg;
    record.semesterExam = sem;
    record.total = total;
    record.grade = grade;
    record.gradePoints = gradePoints;
  } else {
    record = {
      id: `mk-${crypto.randomUUID().slice(0, 8)}`,
      studentId,
      subjectId,
      semester: 3,
      internal1: i1,
      internal2: i2,
      assignment: asg,
      semesterExam: sem,
      total,
      grade,
      gradePoints,
    };
    db.marks.push(record);
  }
  res.json({ record });
});

// Quiz submit with automatic server-side grading
erpRouter.post('/quizzes/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
  const quiz = db.quizzes.find((q) => q.id === req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });

  const { answers } = req.body as { answers?: number[] };
  if (!Array.isArray(answers)) {
    return res.status(400).json({ error: 'Quiz answers are required.' });
  }

  let score = 0;
  quiz.questions.forEach((q, idx) => {
    if (answers[idx] === q.correctIndex) score += 1;
  });

  const attempt = {
    id: `qa-${crypto.randomUUID().slice(0, 8)}`,
    quizId: quiz.id,
    studentId: req.authUser!.id,
    answers,
    score,
    total: quiz.questions.length,
    submittedAt: new Date().toISOString(),
  };

  db.quizAttempts = db.quizAttempts.filter(
    (a) => !(a.quizId === quiz.id && a.studentId === req.authUser!.id)
  );
  db.quizAttempts.push(attempt);

  res.json({ attempt, questionsWithAnswers: quiz.questions });
});

// Faculty: create quiz
erpRouter.post('/quizzes', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { title, subjectId, durationMinutes, dueDate, questions } = req.body as {
    title?: string;
    subjectId?: string;
    durationMinutes?: number;
    dueDate?: string;
    questions?: Array<{ type: 'mcq' | 'true_false'; prompt: string; options: string[]; correctIndex: number }>;
  };
  if (!title?.trim() || !subjectId || !Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ error: 'Title, subject, and at least one question are required.' });
  }
  if (req.authUser!.role === 'faculty' && !(req.authUser!.assignedSubjectIds ?? []).includes(subjectId)) {
    return res.status(403).json({ error: 'You are not assigned to create quizzes for this subject.' });
  }
  const newQuiz = {
    id: `qz-${crypto.randomUUID().slice(0, 8)}`,
    title: title.trim().slice(0, 120),
    subjectId,
    createdBy: req.authUser!.id,
    durationMinutes: Math.min(180, Math.max(2, Number(durationMinutes) || 10)),
    dueDate: dueDate || '2027-01-20',
    questions: questions.map((q, i) => {
      const options = Array.isArray(q.options) ? q.options.map((o) => String(o).slice(0, 200)) : [];
      const correctIndex = Math.min(Math.max(0, Number(q.correctIndex) || 0), Math.max(0, options.length - 1));
      return {
        id: `q-${crypto.randomUUID().slice(0, 6)}-${i}`,
        type: q.type === 'true_false' ? ('true_false' as const) : ('mcq' as const),
        prompt: String(q.prompt || '').trim().slice(0, 400),
        options,
        correctIndex,
      };
    }),
  };
  db.quizzes.unshift(newQuiz);
  res.status(201).json({ quiz: newQuiz });
});

// Faculty: create assignment
erpRouter.post('/assignments', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { title, subjectId, description, dueDate, maxMarks, attachmentName } = req.body as {
    title?: string;
    subjectId?: string;
    description?: string;
    dueDate?: string;
    maxMarks?: number;
    attachmentName?: string;
  };
  if (!title?.trim() || !subjectId || !dueDate) {
    return res.status(400).json({ error: 'Title, subject, and deadline are required.' });
  }
  if (req.authUser!.role === 'faculty' && !(req.authUser!.assignedSubjectIds ?? []).includes(subjectId)) {
    return res.status(403).json({ error: 'You are not assigned to post assignments for this subject.' });
  }
  const asg = {
    id: `asg-${crypto.randomUUID().slice(0, 8)}`,
    title: title.trim().slice(0, 120),
    subjectId,
    facultyId: req.authUser!.id,
    description: description?.trim().slice(0, 800) || 'Refer to lecture instructions.',
    dueDate,
    maxMarks: Math.min(100, Math.max(5, Number(maxMarks) || 10)),
    attachmentName: attachmentName?.trim().slice(0, 120) || undefined,
  };
  db.assignments.unshift(asg);
  db.notifications.unshift({
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    title: `New Assignment: ${asg.title}`,
    message: `Due on ${asg.dueDate} (${asg.maxMarks} marks). Posted by ${req.authUser!.name}.`,
    category: 'Assignment',
    targetRole: 'student',
    createdBy: req.authUser!.name,
    createdAt: new Date().toISOString(),
    readBy: [],
  });
  res.status(201).json({ assignment: asg });
});

// Student: submit assignment
erpRouter.post('/assignments/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
  const asg = db.assignments.find((a) => a.id === req.params.id);
  if (!asg) return res.status(404).json({ error: 'Assignment not found.' });

  const { fileName, fileType, notes } = req.body as {
    fileName?: string;
    fileType?: string;
    notes?: string;
  };
  if (!fileName?.trim()) {
    return res.status(400).json({ error: 'Please select a file or enter the document name.' });
  }

  const today = new Date().toISOString().slice(0, 10);
  const isLate = today > asg.dueDate;

  const existingIdx = db.submissions.findIndex(
    (s) => s.assignmentId === asg.id && s.studentId === req.authUser!.id
  );
  const submission = {
    id: `subm-${crypto.randomUUID().slice(0, 8)}`,
    assignmentId: asg.id,
    studentId: req.authUser!.id,
    fileName: fileName.trim().slice(0, 120),
    fileType: fileType || 'application/pdf',
    notes: notes?.trim().slice(0, 400) || '',
    submittedAt: today,
    status: (isLate ? 'Late' : 'Submitted') as 'Late' | 'Submitted',
  };

  if (existingIdx >= 0) db.submissions[existingIdx] = submission;
  else db.submissions.push(submission);

  res.status(201).json({ submission });
});

// Faculty: grade submission
erpRouter.post('/submissions/:id/grade', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const sub = db.submissions.find((s) => s.id === req.params.id);
  if (!sub) return res.status(404).json({ error: 'Submission not found.' });
  const asg = db.assignments.find((a) => a.id === sub.assignmentId);
  if (req.authUser!.role === 'faculty' && (!asg || !(req.authUser!.assignedSubjectIds ?? []).includes(asg.subjectId))) {
    return res.status(403).json({ error: 'You are not authorized to grade submissions for this subject.' });
  }
  const { marksAwarded, feedback } = req.body as { marksAwarded?: number; feedback?: string };
  const cap = asg?.maxMarks ?? 100;
  sub.marksAwarded = Math.min(cap, Math.max(0, Number(marksAwarded) || 0));
  sub.feedback = feedback?.trim().slice(0, 400) || 'Reviewed.';
  sub.status = 'Graded';
  res.json({ submission: sub });
});

// Student queries to faculty
erpRouter.post('/queries', requireAuth, (req: AuthedRequest, res: Response) => {
  const { subjectId, question } = req.body as { subjectId?: string; question?: string };
  const sub = db.subjects.find((s) => s.id === subjectId);
  if (!sub || !question?.trim()) {
    return res.status(400).json({ error: 'Subject and question are required.' });
  }
  const q = {
    id: `qry-${crypto.randomUUID().slice(0, 8)}`,
    studentId: req.authUser!.id,
    facultyId: sub.facultyId,
    subjectId: sub.id,
    question: question.trim().slice(0, 500),
    status: 'Open' as const,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  db.queries.unshift(q);
  res.status(201).json({ query: q });
});

erpRouter.post('/queries/:id/reply', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const q = db.queries.find((item) => item.id === req.params.id);
  if (!q) return res.status(404).json({ error: 'Query not found.' });
  if (req.authUser!.role === 'faculty' && q.facultyId !== req.authUser!.id) {
    return res.status(403).json({ error: 'You can only reply to queries assigned to you.' });
  }
  const { reply } = req.body as { reply?: string };
  if (!reply?.trim()) return res.status(400).json({ error: 'Reply text is required.' });
  q.reply = reply.trim().slice(0, 600);
  q.status = 'Answered';
  res.json({ query: q });
});

// ==========================================
// 5. FEES & VERIFIED PAYMENTS
// ==========================================

erpRouter.get('/payments', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const fees =
    user.role === 'admin'
      ? db.fees.map((f) => ({ ...f, studentName: db.users.find((u) => u.id === f.studentId)?.name ?? '' }))
      : db.fees.filter((f) => f.studentId === user.id);

  const payments =
    user.role === 'admin'
      ? db.payments.map((p) => ({ ...p, studentName: db.users.find((u) => u.id === p.studentId)?.name ?? '' }))
      : db.payments.filter((p) => p.studentId === user.id);

  res.json({ fees, payments });
});

erpRouter.post('/payments/pay', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const { feeItemIds, method, payerHint } = req.body as {
    feeItemIds?: string[];
    method?: 'UPI' | 'Debit Card' | 'Credit Card' | 'Net Banking';
    payerHint?: string;
  };
  if (!Array.isArray(feeItemIds) || feeItemIds.length === 0 || !method) {
    return res.status(400).json({ error: 'Select at least one pending fee item and a payment method.' });
  }

  const targetFees = db.fees.filter(
    (f) => feeItemIds.includes(f.id) && f.status === 'Pending' && (user.role === 'admin' || f.studentId === user.id)
  );
  if (targetFees.length === 0) {
    return res.status(400).json({ error: 'No eligible pending fee items found for this account.' });
  }

  const totalAmount = targetFees.reduce((sum, f) => sum + f.amount, 0);
  const paymentId = `pay-${crypto.randomUUID().slice(0, 8)}`;
  const receiptNo = `RCP-2026-${crypto.randomInt(1000, 9999)}`;
  const referenceId = `${method.replace(/\s+/g, '').slice(0, 3).toUpperCase()}${crypto.randomInt(100000000, 999999999)}`;
  const paidAt = new Date().toISOString();

  for (const fee of targetFees) {
    fee.status = 'Paid';
    fee.paidAt = paidAt.slice(0, 10);
    fee.paymentId = paymentId;
  }

  const record = {
    id: paymentId,
    receiptNo,
    studentId: targetFees[0].studentId,
    feeItemIds: targetFees.map((f) => f.id),
    amount: totalAmount,
    method,
    referenceId,
    status: 'Verified' as const,
    paidAt,
    payerHint: (payerHint || method).trim().slice(0, 40),
  };
  db.payments.unshift(record);

  db.notifications.unshift({
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    title: `Payment Receipt ${receiptNo}`,
    message: `₹${totalAmount.toLocaleString('en-IN')} received via ${method} (Ref: ${referenceId}). Receipt ready to download.`,
    category: 'Fee',
    targetRole: 'student',
    createdBy: 'Accounts Office',
    createdAt: paidAt,
    readBy: [],
  });

  res.status(201).json({ payment: record, paidCount: targetFees.length });
});

// ==========================================
// 6. NOTIFICATIONS & ANNOUNCEMENTS
// ==========================================

erpRouter.get('/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const items = db.notifications
    .filter((n) => user.role === 'admin' || n.targetRole === 'all' || n.targetRole === user.role)
    .map((n) => ({
      ...n,
      isRead: n.readBy.includes(user.id),
    }));
  res.json({ notifications: items });
});

erpRouter.post('/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
  const n = db.notifications.find((item) => item.id === req.params.id);
  if (n && !n.readBy.includes(req.authUser!.id)) {
    n.readBy.push(req.authUser!.id);
  }
  res.json({ ok: true });
});

erpRouter.post('/notifications/mark-all-read', requireAuth, (req: AuthedRequest, res: Response) => {
  for (const n of db.notifications) {
    if (!n.readBy.includes(req.authUser!.id)) {
      n.readBy.push(req.authUser!.id);
    }
  }
  res.json({ ok: true });
});

erpRouter.post('/notifications', requireAuth, requireRole('faculty', 'admin'), (req: AuthedRequest, res: Response) => {
  const { title, message, category, targetRole } = req.body as {
    title?: string;
    message?: string;
    category?: (typeof db.notifications)[number]['category'];
    targetRole?: 'all' | ErpRole;
  };
  if (!title?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Headline and message are required.' });
  }
  const item = {
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    title: title.trim().slice(0, 120),
    message: message.trim().slice(0, 800),
    category: category || 'Academic',
    targetRole: targetRole || 'all',
    createdBy: req.authUser!.name,
    createdAt: new Date().toISOString(),
    readBy: [req.authUser!.id],
  };
  db.notifications.unshift(item);
  res.status(201).json({ notification: item });
});

// ==========================================
// 7. STUDENT SERVICES, LIBRARY, HOSTEL, TRANSPORT
// ==========================================

erpRouter.get('/services', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const requests =
    user.role === 'admin'
      ? db.serviceRequests.map((r) => {
          const isAnon = r.meta?.anonymous === 'true';
          return {
            ...r,
            userId: isAnon ? 'anonymous' : r.userId,
            userName: isAnon ? 'Anonymous' : db.users.find((u) => u.id === r.userId)?.name ?? '',
          };
        })
      : db.serviceRequests.filter((r) => r.userId === user.id);

  const directory = db.users
    .filter((u) => u.role === 'faculty' || u.role === 'admin')
    .map((u) => ({
      name: u.name,
      role: u.designation || u.role,
      department: db.departments.find((d) => d.id === u.departmentId)?.name ?? 'Administration',
      email: u.email,
      phone: u.phone,
    }));

  const myLoans = db.libraryLoans
    .filter((l) => l.userId === user.id)
    .map((l) => ({
      ...l,
      book: db.libraryBooks.find((b) => b.id === l.bookId),
    }));

  res.json({
    requests,
    directory,
    libraryBooks: db.libraryBooks,
    libraryLoans: myLoans,
    hostel: db.hostel,
    transportRoutes: db.transportRoutes,
  });
});

erpRouter.post('/services/request', requireAuth, (req: AuthedRequest, res: Response) => {
  const { type, title, description, meta } = req.body as {
    type?: ServiceRequest['type'];
    title?: string;
    description?: string;
    meta?: Record<string, unknown>;
  };
  const allowedTypes: ServiceRequest['type'][] = [
    'Bonafide Certificate',
    'Medical Leave',
    'Leave Application',
    'Attendance Correction',
    'Revaluation',
    'Grievance',
    'Document Request',
    'Hostel Complaint',
    'Hostel Leave',
    'Helpdesk',
    'Student Feedback',
  ];
  if (!type || !allowedTypes.includes(type) || !title?.trim() || !description?.trim()) {
    return res.status(400).json({ error: 'Valid request type, subject, and details are required.' });
  }

  const safeMeta: Record<string, string> = {};
  if (meta && typeof meta === 'object') {
    for (const [key, val] of Object.entries(meta).slice(0, 10)) {
      if (/^[a-zA-Z0-9_]+$/.test(key) && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
        safeMeta[key] = String(val).trim().slice(0, 200);
      }
    }
  }
  if (type === 'Grievance' && !safeMeta.ticketNo) {
    safeMeta.ticketNo = `GRV-${crypto.randomInt(1000, 9999)}`;
  } else if (type === 'Student Feedback' && !safeMeta.ticketNo) {
    safeMeta.ticketNo = `FDB-${crypto.randomInt(1000, 9999)}`;
  } else if (!safeMeta.ticketNo) {
    safeMeta.ticketNo = `SRV-${crypto.randomInt(1000, 9999)}`;
  }

  const reqItem: ServiceRequest = {
    id: `srv-${crypto.randomUUID().slice(0, 8)}`,
    userId: req.authUser!.id,
    type,
    title: title.trim().slice(0, 120),
    description: description.trim().slice(0, 800),
    meta: safeMeta,
    status: 'Submitted',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  db.serviceRequests.unshift(reqItem);

  if (type === 'Grievance') {
    db.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      title: `New Grievance Filed (${safeMeta.ticketNo})`,
      message: `${safeMeta.priority ? `[${safeMeta.priority}] ` : ''}${reqItem.title} — submitted for administrative review.`,
      category: 'Department',
      targetRole: 'admin',
      createdBy: safeMeta.anonymous === 'true' ? 'Anonymous' : req.authUser!.name,
      createdAt: new Date().toISOString(),
      readBy: [],
    });
  }

  res.status(201).json({ request: reqItem });
});

erpRouter.patch('/services/request/:id', requireAuth, requireRole('admin', 'faculty'), (req: AuthedRequest, res: Response) => {
  const item = db.serviceRequests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Request not found.' });
  const { status, adminNote } = req.body as { status?: ServiceRequest['status']; adminNote?: string };
  const allowedStatuses: ServiceRequest['status'][] = ['Submitted', 'In Review', 'Approved', 'Rejected', 'Resolved'];
  if (status && allowedStatuses.includes(status)) item.status = status;
  if (typeof adminNote === 'string') item.adminNote = adminNote.trim().slice(0, 300);
  res.json({ request: item });
});

erpRouter.post('/library/:bookId/borrow', requireAuth, (req: AuthedRequest, res: Response) => {
  const book = db.libraryBooks.find((b) => b.id === req.params.bookId);
  if (!book) return res.status(404).json({ error: 'Book not found.' });
  if (book.format === 'Physical' && book.availableCopies <= 0) {
    // Reserve if unavailable
    const loan = {
      id: `ln-${crypto.randomUUID().slice(0, 8)}`,
      bookId: book.id,
      userId: req.authUser!.id,
      borrowedAt: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
      status: 'Reserved' as const,
      fineAmount: 0,
    };
    db.libraryLoans.unshift(loan);
    return res.status(201).json({ loan, action: 'Reserved' });
  }
  if (book.format === 'Physical') book.availableCopies -= 1;
  const loan = {
    id: `ln-${crypto.randomUUID().slice(0, 8)}`,
    bookId: book.id,
    userId: req.authUser!.id,
    borrowedAt: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
    status: 'Borrowed' as const,
    fineAmount: 0,
  };
  db.libraryLoans.unshift(loan);
  return res.status(201).json({ loan, action: 'Borrowed' });
});

erpRouter.post('/library/loans/:loanId/return', requireAuth, (req: AuthedRequest, res: Response) => {
  const loan = db.libraryLoans.find((l) => l.id === req.params.loanId && l.userId === req.authUser!.id);
  if (!loan) return res.status(404).json({ error: 'Loan record not found.' });
  loan.status = 'Returned';
  loan.returnedAt = new Date().toISOString().slice(0, 10);
  const book = db.libraryBooks.find((b) => b.id === loan.bookId);
  if (book && book.format === 'Physical') book.availableCopies += 1;
  res.json({ loan });
});

// ==========================================
// 8. ADMINISTRATOR CONSOLE
// ==========================================

erpRouter.get('/admin/overview', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  res.json({
    config: db.config,
    users: db.users.map(toPublicUser),
    departments: db.departments,
    subjects: db.subjects,
    fees: db.fees,
    payments: db.payments,
    serviceRequests: db.serviceRequests.map((r) => {
      const isAnon = r.meta?.anonymous === 'true';
      return {
        ...r,
        userId: isAnon ? 'anonymous' : r.userId,
        userName: isAnon ? 'Anonymous' : db.users.find((u) => u.id === r.userId)?.name ?? '',
      };
    }),
    analytics: {
      totalCollected: db.payments.reduce((s, p) => s + p.amount, 0),
      totalPending: db.fees.filter((f) => f.status === 'Pending').reduce((s, f) => s + f.amount, 0),
      avgAttendance: calculateAttendancePct(db.attendance),
      studentCount: db.users.filter((u) => u.role === 'student').length,
      facultyCount: db.users.filter((u) => u.role === 'faculty').length,
    },
  });
});

erpRouter.patch('/admin/config', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { name, shortName, tagline, campusAddress, academicYear, minAttendancePct, helplinePhone, helplineEmail } =
    req.body as Partial<typeof db.config>;
  if (typeof name === 'string' && name.trim()) db.config.name = name.trim().slice(0, 80);
  if (typeof shortName === 'string' && shortName.trim()) db.config.shortName = shortName.trim().slice(0, 40);
  if (typeof tagline === 'string') db.config.tagline = tagline.trim().slice(0, 120);
  if (typeof campusAddress === 'string') db.config.campusAddress = campusAddress.trim().slice(0, 180);
  if (typeof academicYear === 'string') db.config.academicYear = academicYear.trim().slice(0, 60);
  if (typeof minAttendancePct === 'number') {
    db.config.minAttendancePct = Math.min(95, Math.max(50, minAttendancePct));
  }
  if (typeof helplinePhone === 'string') db.config.helplinePhone = helplinePhone.trim().slice(0, 30);
  if (typeof helplineEmail === 'string') db.config.helplineEmail = helplineEmail.trim().slice(0, 80);
  res.json({ config: db.config });
});

erpRouter.post('/admin/users', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { name, universityId, email, phone, role, departmentId, semester, designation } = req.body as {
    name?: string;
    universityId?: string;
    email?: string;
    phone?: string;
    role?: ErpRole;
    departmentId?: string;
    semester?: number;
    designation?: string;
  };
  if (!name?.trim() || !universityId?.trim() || !email?.trim() || !role) {
    return res.status(400).json({ error: 'Name, University ID, email, and role are required.' });
  }
  if (findUserByIdentifier(email) || findUserByIdentifier(universityId)) {
    return res.status(409).json({ error: 'User ID or email already exists.' });
  }
  const newUser = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    universityId: universityId.trim().toUpperCase(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone?.trim() || '9800000000',
    role,
    departmentId: departmentId || 'dept-cs',
    program: role === 'student' ? 'B.Tech Program' : undefined,
    semester: role === 'student' ? Number(semester) || 1 : undefined,
    section: role === 'student' ? 'A' : undefined,
    designation: role !== 'student' ? designation || 'Faculty' : undefined,
    passwordHash: '',
    biometricEnabled: false,
    notificationsEnabled: true,
    active: true,
    assignedSubjectIds: role === 'faculty' ? ['sub-ds'] : undefined,
  };
  db.users.push(newUser);
  res.status(201).json({ user: toPublicUser(newUser) });
});

erpRouter.patch('/admin/users/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const user = getUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { active, role, permissions } = req.body as {
    active?: boolean;
    role?: ErpRole;
    permissions?: string[];
  };
  if (typeof active === 'boolean') user.active = active;
  if (role && ['student', 'faculty', 'admin'].includes(role)) user.role = role;
  if (Array.isArray(permissions)) user.permissions = permissions;
  res.json({ user: toPublicUser(user) });
});

erpRouter.post('/admin/departments', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { code, name, hodName, block } = req.body as {
    code?: string;
    name?: string;
    hodName?: string;
    block?: string;
  };
  if (!code?.trim() || !name?.trim()) {
    return res.status(400).json({ error: 'Department code and name are required.' });
  }
  const dept = {
    id: `dept-${crypto.randomUUID().slice(0, 6)}`,
    code: code.trim().toUpperCase(),
    name: name.trim(),
    hodName: hodName?.trim() || 'TBA',
    block: block?.trim() || 'Block A',
  };
  db.departments.push(dept);
  res.status(201).json({ department: dept });
});

erpRouter.post('/admin/fees', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { studentId, category, title, amount, dueDate } = req.body as {
    studentId?: string;
    category?: (typeof db.fees)[number]['category'];
    title?: string;
    amount?: number;
    dueDate?: string;
  };
  if (!studentId || !title?.trim() || !amount || amount <= 0 || !dueDate) {
    return res.status(400).json({ error: 'Student, title, valid amount, and due date are required.' });
  }
  if (!db.users.some((u) => u.id === studentId && u.role === 'student')) {
    return res.status(404).json({ error: 'Selected student account was not found.' });
  }
  const fee = {
    id: `fee-${crypto.randomUUID().slice(0, 8)}`,
    studentId,
    category: category || 'University Charges',
    title: title.trim().slice(0, 120),
    semester: 3,
    amount: Math.round(amount),
    dueDate,
    status: 'Pending' as const,
  };
  db.fees.unshift(fee);
  res.status(201).json({ fee });
});

erpRouter.get('/admin/export/:dataset', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const ds = req.params.dataset;
  let csv = '';
  if (ds === 'students') {
    csv = [
      'University ID,Name,Email,Phone,Program,Semester,Section,Status',
      ...db.users
        .filter((u) => u.role === 'student')
        .map((u) =>
          [
            csvCell(u.universityId),
            csvCell(u.name),
            csvCell(u.email),
            csvCell(u.phone),
            csvCell(u.program ?? ''),
            csvCell(u.semester ?? ''),
            csvCell(u.section ?? ''),
            csvCell(u.active ? 'Active' : 'Inactive'),
          ].join(',')
        ),
    ].join('\n');
  } else if (ds === 'payments') {
    csv = [
      'Receipt No,Student ID,Amount,Method,Reference,Status,Date',
      ...db.payments.map((p) =>
        [
          csvCell(p.receiptNo),
          csvCell(p.studentId),
          csvCell(p.amount),
          csvCell(p.method),
          csvCell(p.referenceId),
          csvCell(p.status),
          csvCell(p.paidAt.slice(0, 10)),
        ].join(',')
      ),
    ].join('\n');
  } else {
    return res.status(400).json({ error: 'Unknown export dataset.' });
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="unisphere-${ds}.csv"`);
  return res.send(csv);
});
