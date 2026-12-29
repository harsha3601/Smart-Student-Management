export type ErpRole = 'student' | 'faculty' | 'admin';

export interface UniversityConfig {
  name: string;
  shortName: string;
  tagline: string;
  campusAddress: string;
  emailDomain: string;
  academicYear: string;
  minAttendancePct: number;
  helplinePhone: string;
  helplineEmail: string;
}

export interface ErpUser {
  id: string;
  universityId: string;
  name: string;
  email: string;
  phone: string;
  role: ErpRole;
  departmentId: string;
  program?: string;
  semester?: number;
  section?: string;
  designation?: string;
  avatarUrl?: string;
  passwordHash: string;
  biometricEnabled: boolean;
  notificationsEnabled: boolean;
  active: boolean;
  assignedSubjectIds?: string[];
  permissions?: string[];
  bloodGroup?: string;
  dob?: string;
  address?: string;
  seatNumber?: string;
  examCenter?: string;
}

export type PublicUser = Omit<ErpUser, 'passwordHash'>;

export interface Department {
  id: string;
  code: string;
  name: string;
  hodName: string;
  block: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  semester: number;
  credits: number;
  type: 'Theory' | 'Lab' | 'Project';
  facultyId: string;
  syllabusUnits: string[];
  materials: Array<{ id: string; title: string; type: 'PDF' | 'Slides' | 'Notes'; uploadedAt: string; summary: string }>;
}

export interface TimetableSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  subjectId: string;
  facultyId: string;
  room: string;
  sessionType: 'Lecture' | 'Lab' | 'Tutorial' | 'Special Class';
  semester: number;
  departmentId: string;
  section: string;
  note?: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  subjectId: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  markedBy: string;
  remark?: string;
}

export interface MarkRecord {
  id: string;
  studentId: string;
  subjectId: string;
  semester: number;
  internal1: number; // out of 20
  internal2: number; // out of 20
  assignment: number; // out of 10
  semesterExam: number; // out of 50
  total: number; // out of 100
  grade: string;
  gradePoints: number;
}

export interface ExamSchedule {
  id: string;
  subjectId: string;
  examType: 'Internal' | 'Semester' | 'Supplementary' | 'Online';
  date: string;
  time: string;
  room: string;
  maxMarks: number;
  instructions: string;
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'true_false';
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface Quiz {
  id: string;
  title: string;
  subjectId: string;
  createdBy: string;
  durationMinutes: number;
  dueDate: string;
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  answers: number[];
  score: number;
  total: number;
  submittedAt: string;
}

export interface Assignment {
  id: string;
  title: string;
  subjectId: string;
  facultyId: string;
  description: string;
  dueDate: string;
  maxMarks: number;
  attachmentName?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  fileName: string;
  fileType: string;
  notes: string;
  submittedAt: string;
  status: 'Submitted' | 'Late' | 'Graded';
  marksAwarded?: number;
  feedback?: string;
}

export interface FeeItem {
  id: string;
  studentId: string;
  category: 'Tuition' | 'Examination' | 'Hostel' | 'Transport' | 'University Charges';
  title: string;
  semester: number;
  amount: number;
  dueDate: string;
  status: 'Pending' | 'Paid';
  paidAt?: string;
  paymentId?: string;
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  studentId: string;
  feeItemIds: string[];
  amount: number;
  method: 'UPI' | 'Debit Card' | 'Credit Card' | 'Net Banking';
  referenceId: string;
  status: 'Verified';
  paidAt: string;
  payerHint: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category:
    | 'Academic'
    | 'Examination'
    | 'Attendance'
    | 'Fee'
    | 'Assignment'
    | 'Timetable'
    | 'Holiday'
    | 'Department'
    | 'Emergency';
  targetRole: 'all' | ErpRole;
  createdBy: string;
  createdAt: string;
  readBy: string[];
}

export interface ServiceRequest {
  id: string;
  userId: string;
  type:
    | 'Bonafide Certificate'
    | 'Medical Leave'
    | 'Leave Application'
    | 'Attendance Correction'
    | 'Revaluation'
    | 'Grievance'
    | 'Document Request'
    | 'Hostel Complaint'
    | 'Hostel Leave'
    | 'Helpdesk'
    | 'Student Feedback';
  title: string;
  description: string;
  meta?: Record<string, string>;
  status: 'Submitted' | 'In Review' | 'Approved' | 'Resolved' | 'Rejected';
  createdAt: string;
  adminNote?: string;
}

export interface StudentQuery {
  id: string;
  studentId: string;
  facultyId: string;
  subjectId: string;
  question: string;
  reply?: string;
  status: 'Open' | 'Answered';
  createdAt: string;
}

export interface LibraryBook {
  id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  format: 'Physical' | 'E-Book';
  totalCopies: number;
  availableCopies: number;
  shelfLocation: string;
  downloadLabel?: string;
}

export interface LibraryLoan {
  id: string;
  bookId: string;
  userId: string;
  borrowedAt: string;
  dueDate: string;
  returnedAt?: string;
  status: 'Borrowed' | 'Reserved' | 'Returned';
  fineAmount: number;
}

export interface HostelInfo {
  block: string;
  roomNumber: string;
  roomType: string;
  wardenName: string;
  wardenPhone: string;
  annualFee: number;
  feeStatus: 'Paid' | 'Pending';
  roommates: string[];
  announcements: string[];
  messMenu: Array<{ day: string; breakfast: string; lunch: string; dinner: string }>;
}

export interface TransportRoute {
  id: string;
  routeCode: string;
  name: string;
  driverName: string;
  driverPhone: string;
  vehicleNo: string;
  annualFee: number;
  status: 'On Time' | 'Delayed 10m' | 'Scheduled';
  currentStopIndex: number;
  stops: Array<{ name: string; time: string }>;
  announcement?: string;
}

export interface AcademicEvent {
  id: string;
  date: string;
  title: string;
  type: 'Academic' | 'Holiday' | 'Exam' | 'Event';
}
