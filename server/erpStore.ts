import crypto from 'crypto';
import type {
  AcademicEvent,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  Department,
  ErpRole,
  ErpUser,
  ExamSchedule,
  FeeItem,
  HostelInfo,
  LibraryBook,
  LibraryLoan,
  MarkRecord,
  NotificationItem,
  PaymentRecord,
  PublicUser,
  Quiz,
  QuizAttempt,
  ServiceRequest,
  StudentQuery,
  Subject,
  TimetableSlot,
  TransportRoute,
  UniversityConfig,
} from './erpTypes.ts';

function computeGrade(total: number): { grade: string; gradePoints: number } {
  if (total >= 90) return { grade: 'O', gradePoints: 10 };
  if (total >= 80) return { grade: 'A+', gradePoints: 9 };
  if (total >= 70) return { grade: 'A', gradePoints: 8 };
  if (total >= 60) return { grade: 'B+', gradePoints: 7 };
  if (total >= 55) return { grade: 'B', gradePoints: 6 };
  if (total >= 50) return { grade: 'C', gradePoints: 5 };
  if (total >= 40) return { grade: 'P', gradePoints: 4 };
  return { grade: 'F', gradePoints: 0 };
}

export interface ErpDatabase {
  config: UniversityConfig;
  users: ErpUser[];
  departments: Department[];
  subjects: Subject[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  marks: MarkRecord[];
  exams: ExamSchedule[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  fees: FeeItem[];
  payments: PaymentRecord[];
  notifications: NotificationItem[];
  serviceRequests: ServiceRequest[];
  queries: StudentQuery[];
  libraryBooks: LibraryBook[];
  libraryLoans: LibraryLoan[];
  hostel: HostelInfo;
  transportRoutes: TransportRoute[];
  academicCalendar: AcademicEvent[];
  otpStore: Record<string, { code: string; expiresAt: number; targetUserId?: string }>;
}

function makeAttendance(
  studentId: string,
  subjectId: string,
  total: number,
  presentCount: number,
  lateCount: number,
  markedBy: string
): AttendanceRecord[] {
  const rows: AttendanceRecord[] = [];
  const today = new Date('2026-12-29T09:00:00Z');
  for (let i = 0; i < total; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - (total - 1 - i) * 2);
    const iso = d.toISOString().slice(0, 10);
    let status: 'present' | 'absent' | 'late' = 'present';
    if (i >= presentCount && i < presentCount + lateCount) status = 'late';
    else if (i >= presentCount + lateCount) status = 'absent';
    rows.push({
      id: `att-${studentId}-${subjectId}-${i}`,
      studentId,
      subjectId,
      date: iso,
      status,
      markedBy,
      remark: status === 'late' ? 'Arrived 10m late' : status === 'absent' ? 'Unexcused' : undefined,
    });
  }
  return rows;
}

function buildInitialDb(): ErpDatabase {
  const config: UniversityConfig = {
    name: 'Meridian University',
    shortName: 'UniSphere ERP',
    tagline: 'Unified Digital Campus Platform',
    campusAddress: 'Knowledge Park Road, Bengaluru – 560 064, Karnataka',
    emailDomain: 'meridian.edu.in',
    academicYear: '2026–27 (Odd Semester)',
    minAttendancePct: 75,
    helplinePhone: '+91 80 4120 8800',
    helplineEmail: 'helpdesk@meridian.edu.in',
  };

  const departments: Department[] = [
    { id: 'dept-cs', code: 'CSE', name: 'Computer Science & Engineering', hodName: 'Dr. Arvind Menon', block: 'Block A' },
    { id: 'dept-ai', code: 'AIML', name: 'Artificial Intelligence & Data Science', hodName: 'Dr. Priya Natarajan', block: 'Block C' },
    { id: 'dept-ec', code: 'ECE', name: 'Electronics & Communication', hodName: 'Dr. Rajesh Iyer', block: 'Block B' },
  ];

  const users: ErpUser[] = [
    {
      id: 'usr-stu-1',
      universityId: 'MU26CS104',
      name: 'Riya Sharma',
      email: 'riya.sharma@meridian.edu.in',
      phone: '9845011223',
      role: 'student',
      departmentId: 'dept-cs',
      program: 'B.Tech Computer Science & Engineering',
      semester: 3,
      section: 'A',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: true,
      notificationsEnabled: true,
      active: true,
      bloodGroup: 'O+',
      dob: '2006-05-14',
      address: '42 Residency Layout, Bengaluru',
      seatNumber: 'MU-2026-3A-041',
      examCenter: 'Academic Block A — Hall 204',
    },
    {
      id: 'usr-stu-2',
      universityId: 'MU26CS112',
      name: 'Kabir Rao',
      email: 'kabir.rao@meridian.edu.in',
      phone: '9845011290',
      role: 'student',
      departmentId: 'dept-cs',
      program: 'B.Tech Computer Science & Engineering',
      semester: 3,
      section: 'A',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: false,
      notificationsEnabled: true,
      active: true,
      bloodGroup: 'A+',
      dob: '2006-08-22',
      address: '18 Indiranagar 2nd Stage, Bengaluru',
      seatNumber: 'MU-2026-3A-049',
      examCenter: 'Academic Block A — Hall 204',
    },
    {
      id: 'usr-stu-3',
      universityId: 'MU26AI019',
      name: 'Diya Kulkarni',
      email: 'diya.k@meridian.edu.in',
      phone: '9845011344',
      role: 'student',
      departmentId: 'dept-ai',
      program: 'B.Tech AI & Data Science',
      semester: 3,
      section: 'A',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: true,
      notificationsEnabled: true,
      active: true,
      bloodGroup: 'B+',
      dob: '2006-02-09',
      address: '9 Malleswaram West, Bengaluru',
      seatNumber: 'MU-2026-3AI-019',
      examCenter: 'Academic Block C — Hall 101',
    },
    {
      id: 'usr-stu-4',
      universityId: 'MU26CS128',
      name: 'Arjun Nair',
      email: 'arjun.nair@meridian.edu.in',
      phone: '9845011402',
      role: 'student',
      departmentId: 'dept-cs',
      program: 'B.Tech Computer Science & Engineering',
      semester: 3,
      section: 'A',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: false,
      notificationsEnabled: true,
      active: true,
      bloodGroup: 'AB+',
      dob: '2005-11-30',
      address: '71 Jayanagar 4th Block, Bengaluru',
      seatNumber: 'MU-2026-3A-057',
      examCenter: 'Academic Block A — Hall 204',
    },
    {
      id: 'usr-fac-1',
      universityId: 'FAC-CS-014',
      name: 'Dr. Kavya Sundaram',
      email: 'kavya.s@meridian.edu.in',
      phone: '9880022110',
      role: 'faculty',
      departmentId: 'dept-cs',
      designation: 'Associate Professor',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: true,
      notificationsEnabled: true,
      active: true,
      assignedSubjectIds: ['sub-ds', 'sub-ai', 'sub-dslab'],
      permissions: ['attendance.mark', 'marks.edit', 'assignments.create', 'quizzes.create', 'announcements.post'],
    },
    {
      id: 'usr-fac-2',
      universityId: 'FAC-CS-022',
      name: 'Prof. Vikram Hegde',
      email: 'vikram.h@meridian.edu.in',
      phone: '9880022199',
      role: 'faculty',
      departmentId: 'dept-cs',
      designation: 'Assistant Professor',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: false,
      notificationsEnabled: true,
      active: true,
      assignedSubjectIds: ['sub-dbms', 'sub-os'],
      permissions: ['attendance.mark', 'marks.edit', 'assignments.create'],
    },
    {
      id: 'usr-adm-1',
      universityId: 'ADM-001',
      name: 'Dr. Sanjay Verma',
      email: 'admin@meridian.edu.in',
      phone: '9844099000',
      role: 'admin',
      departmentId: 'dept-cs',
      designation: 'Dean of Academic Systems',
      avatarUrl: '',
      passwordHash: '',
      biometricEnabled: true,
      notificationsEnabled: true,
      active: true,
      permissions: ['*'],
    },
  ];

  const subjects: Subject[] = [
    {
      id: 'sub-ds',
      code: 'CS301',
      name: 'Data Structures & Algorithms',
      departmentId: 'dept-cs',
      semester: 3,
      credits: 4,
      type: 'Theory',
      facultyId: 'usr-fac-1',
      syllabusUnits: [
        'Unit 1: Asymptotic Analysis & Arrays',
        'Unit 2: Stacks, Queues & Linked Lists',
        'Unit 3: Trees, Heaps & Balanced BSTs',
        'Unit 4: Graphs, BFS/DFS & Shortest Paths',
      ],
      materials: [
        { id: 'mat-1', title: 'Unit 1–2 Lecture Slides (Complexity & Lists)', type: 'Slides', uploadedAt: '2026-12-10', summary: 'Complete complexity proofs, array operations, and doubly linked list pointer diagrams.' },
        { id: 'mat-2', title: 'Graph Algorithms Cheat Sheet', type: 'PDF', uploadedAt: '2026-12-21', summary: 'Dijkstra, Bellman-Ford, Prim, and Kruskal step-by-step trace tables.' },
      ],
    },
    {
      id: 'sub-dbms',
      code: 'CS302',
      name: 'Database Management Systems',
      departmentId: 'dept-cs',
      semester: 3,
      credits: 4,
      type: 'Theory',
      facultyId: 'usr-fac-2',
      syllabusUnits: [
        'Unit 1: ER Modeling & Relational Algebra',
        'Unit 2: SQL, Joins & Indexing',
        'Unit 3: Normalization (1NF to BCNF)',
        'Unit 4: Transactions, ACID & Concurrency',
      ],
      materials: [
        { id: 'mat-3', title: 'Normalization Worked Examples', type: 'Notes', uploadedAt: '2026-12-18', summary: 'Functional dependency closures and BCNF decomposition exercises with solutions.' },
      ],
    },
    {
      id: 'sub-os',
      code: 'CS303',
      name: 'Operating Systems',
      departmentId: 'dept-cs',
      semester: 3,
      credits: 3,
      type: 'Theory',
      facultyId: 'usr-fac-2',
      syllabusUnits: [
        'Unit 1: Process Scheduling & Threads',
        'Unit 2: Synchronization & Deadlocks',
        'Unit 3: Virtual Memory & Paging',
        'Unit 4: File Systems & I/O',
      ],
      materials: [
        { id: 'mat-4', title: 'CPU Scheduling Problem Set', type: 'PDF', uploadedAt: '2026-12-15', summary: 'Round Robin, SRTF, and Priority scheduling Gantt chart practice sheets.' },
      ],
    },
    {
      id: 'sub-ai',
      code: 'AI304',
      name: 'Foundations of Artificial Intelligence',
      departmentId: 'dept-cs',
      semester: 3,
      credits: 3,
      type: 'Theory',
      facultyId: 'usr-fac-1',
      syllabusUnits: [
        'Unit 1: Intelligent Agents & Search',
        'Unit 2: Heuristic Search & CSP',
        'Unit 3: Knowledge & Reasoning',
        'Unit 4: Responsible AI & Ethics',
      ],
      materials: [
        { id: 'mat-5', title: 'A* Search & Heuristics Notes', type: 'Notes', uploadedAt: '2026-12-23', summary: 'Admissibility, consistency, and 8-puzzle state-space exploration.' },
      ],
    },
    {
      id: 'sub-dslab',
      code: 'CSL305',
      name: 'Algorithms & SQL Laboratory',
      departmentId: 'dept-cs',
      semester: 3,
      credits: 2,
      type: 'Lab',
      facultyId: 'usr-fac-1',
      syllabusUnits: [
        'Lab 1–4: Sorting, Trees & Graph Implementations',
        'Lab 5–8: Relational Queries, Views & Transactions',
      ],
      materials: [
        { id: 'mat-6', title: 'Lab Manual — Odd Semester 2026', type: 'PDF', uploadedAt: '2026-12-05', summary: 'Complete 8-experiment lab workbook with viva prompts and rubric.' },
      ],
    },
  ];

  const timetable: TimetableSlot[] = [
    { id: 'tt-1', day: 'Monday', startTime: '09:00', endTime: '10:00', subjectId: 'sub-ds', facultyId: 'usr-fac-1', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-2', day: 'Monday', startTime: '10:15', endTime: '11:15', subjectId: 'sub-dbms', facultyId: 'usr-fac-2', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-3', day: 'Monday', startTime: '11:30', endTime: '12:30', subjectId: 'sub-ai', facultyId: 'usr-fac-1', room: 'C-108', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-4', day: 'Monday', startTime: '14:00', endTime: '16:00', subjectId: 'sub-dslab', facultyId: 'usr-fac-1', room: 'Lab-301', sessionType: 'Lab', semester: 3, departmentId: 'dept-cs', section: 'A' },

    { id: 'tt-5', day: 'Tuesday', startTime: '09:00', endTime: '10:00', subjectId: 'sub-os', facultyId: 'usr-fac-2', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-6', day: 'Tuesday', startTime: '10:15', endTime: '11:15', subjectId: 'sub-ds', facultyId: 'usr-fac-1', room: 'A-204', sessionType: 'Tutorial', semester: 3, departmentId: 'dept-cs', section: 'A', note: 'Moved from A-202' },
    { id: 'tt-7', day: 'Tuesday', startTime: '11:30', endTime: '12:30', subjectId: 'sub-dbms', facultyId: 'usr-fac-2', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },

    { id: 'tt-8', day: 'Wednesday', startTime: '09:00', endTime: '10:00', subjectId: 'sub-ai', facultyId: 'usr-fac-1', room: 'C-108', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-9', day: 'Wednesday', startTime: '10:15', endTime: '11:15', subjectId: 'sub-os', facultyId: 'usr-fac-2', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-10', day: 'Wednesday', startTime: '14:00', endTime: '16:00', subjectId: 'sub-dslab', facultyId: 'usr-fac-1', room: 'Lab-301', sessionType: 'Lab', semester: 3, departmentId: 'dept-cs', section: 'A' },

    { id: 'tt-11', day: 'Thursday', startTime: '09:00', endTime: '10:00', subjectId: 'sub-dbms', facultyId: 'usr-fac-2', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-12', day: 'Thursday', startTime: '10:15', endTime: '11:15', subjectId: 'sub-ds', facultyId: 'usr-fac-1', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-13', day: 'Thursday', startTime: '11:30', endTime: '12:30', subjectId: 'sub-os', facultyId: 'usr-fac-2', room: 'A-204', sessionType: 'Tutorial', semester: 3, departmentId: 'dept-cs', section: 'A' },

    { id: 'tt-14', day: 'Friday', startTime: '09:00', endTime: '10:00', subjectId: 'sub-ai', facultyId: 'usr-fac-1', room: 'C-108', sessionType: 'Special Class', semester: 3, departmentId: 'dept-cs', section: 'A', note: 'Exam Revision Clinic' },
    { id: 'tt-15', day: 'Friday', startTime: '10:15', endTime: '11:15', subjectId: 'sub-ds', facultyId: 'usr-fac-1', room: 'A-204', sessionType: 'Lecture', semester: 3, departmentId: 'dept-cs', section: 'A' },
    { id: 'tt-16', day: 'Saturday', startTime: '10:00', endTime: '12:00', subjectId: 'sub-dbms', facultyId: 'usr-fac-2', room: 'Seminar-B', sessionType: 'Special Class', semester: 3, departmentId: 'dept-cs', section: 'A', note: 'SQL Optimization Workshop' },
  ];

  const attendance: AttendanceRecord[] = [
    // Riya (strong overall, one subject slightly under 75% to showcase shortage alert)
    ...makeAttendance('usr-stu-1', 'sub-ds', 20, 17, 1, 'usr-fac-1'), // 90%
    ...makeAttendance('usr-stu-1', 'sub-dbms', 18, 14, 1, 'usr-fac-2'), // 83.3%
    ...makeAttendance('usr-stu-1', 'sub-os', 16, 10, 1, 'usr-fac-2'), // 68.8% (shortage alert!)
    ...makeAttendance('usr-stu-1', 'sub-ai', 15, 13, 1, 'usr-fac-1'), // 93.3%
    ...makeAttendance('usr-stu-1', 'sub-dslab', 10, 9, 0, 'usr-fac-1'), // 90%
    // Kabir
    ...makeAttendance('usr-stu-2', 'sub-ds', 20, 12, 1, 'usr-fac-1'),
    ...makeAttendance('usr-stu-2', 'sub-dbms', 18, 12, 0, 'usr-fac-2'),
    ...makeAttendance('usr-stu-2', 'sub-os', 16, 11, 1, 'usr-fac-2'),
    ...makeAttendance('usr-stu-2', 'sub-ai', 15, 10, 1, 'usr-fac-1'),
    ...makeAttendance('usr-stu-2', 'sub-dslab', 10, 8, 0, 'usr-fac-1'),
    // Diya
    ...makeAttendance('usr-stu-3', 'sub-ds', 20, 18, 1, 'usr-fac-1'),
    ...makeAttendance('usr-stu-3', 'sub-ai', 15, 14, 0, 'usr-fac-1'),
    ...makeAttendance('usr-stu-3', 'sub-dslab', 10, 10, 0, 'usr-fac-1'),
    // Arjun
    ...makeAttendance('usr-stu-4', 'sub-ds', 20, 14, 2, 'usr-fac-1'),
    ...makeAttendance('usr-stu-4', 'sub-dbms', 18, 15, 1, 'usr-fac-2'),
    ...makeAttendance('usr-stu-4', 'sub-os', 16, 13, 1, 'usr-fac-2'),
    ...makeAttendance('usr-stu-4', 'sub-ai', 15, 11, 1, 'usr-fac-1'),
    ...makeAttendance('usr-stu-4', 'sub-dslab', 10, 7, 1, 'usr-fac-1'),
  ];

  const makeMark = (
    id: string,
    studentId: string,
    subjectId: string,
    semester: number,
    internal1: number,
    internal2: number,
    assignment: number,
    semesterExam: number
  ): MarkRecord => {
    const total = internal1 + internal2 + assignment + semesterExam;
    const { grade, gradePoints } = computeGrade(total);
    return { id, studentId, subjectId, semester, internal1, internal2, assignment, semesterExam, total, grade, gradePoints };
  };

  const marks: MarkRecord[] = [
    // Current Semester 3 (Riya)
    makeMark('mk-1', 'usr-stu-1', 'sub-ds', 3, 18, 19, 9, 43),
    makeMark('mk-2', 'usr-stu-1', 'sub-dbms', 3, 17, 16, 9, 39),
    makeMark('mk-3', 'usr-stu-1', 'sub-os', 3, 15, 14, 8, 36),
    makeMark('mk-4', 'usr-stu-1', 'sub-ai', 3, 19, 18, 10, 45),
    makeMark('mk-5', 'usr-stu-1', 'sub-dslab', 3, 19, 19, 9, 44),
    // Previous Semester 2 (Riya) for CGPA history
    makeMark('mk-prev-1', 'usr-stu-1', 'sub-ds', 2, 17, 18, 9, 41),
    makeMark('mk-prev-2', 'usr-stu-1', 'sub-dbms', 2, 16, 17, 8, 38),
    // Kabir
    makeMark('mk-6', 'usr-stu-2', 'sub-ds', 3, 13, 14, 7, 32),
    makeMark('mk-7', 'usr-stu-2', 'sub-dbms', 3, 14, 15, 8, 34),
    makeMark('mk-8', 'usr-stu-2', 'sub-ai', 3, 15, 16, 8, 37),
    // Diya
    makeMark('mk-9', 'usr-stu-3', 'sub-ds', 3, 19, 18, 10, 44),
    makeMark('mk-10', 'usr-stu-3', 'sub-ai', 3, 18, 19, 10, 46),
    // Arjun
    makeMark('mk-11', 'usr-stu-4', 'sub-ds', 3, 16, 15, 8, 37),
    makeMark('mk-12', 'usr-stu-4', 'sub-ai', 3, 17, 16, 9, 40),
  ];

  const exams: ExamSchedule[] = [
    { id: 'ex-1', subjectId: 'sub-ds', examType: 'Semester', date: '2027-01-12', time: '09:30 AM – 12:30 PM', room: 'Block A — Hall 204', maxMarks: 50, instructions: 'Carry printed hall ticket and university ID card. No programmable calculators.' },
    { id: 'ex-2', subjectId: 'sub-dbms', examType: 'Semester', date: '2027-01-15', time: '09:30 AM – 12:30 PM', room: 'Block A — Hall 204', maxMarks: 50, instructions: 'Report 20 minutes prior to commencement. Blue/black ballpoint pen only.' },
    { id: 'ex-3', subjectId: 'sub-os', examType: 'Semester', date: '2027-01-18', time: '09:30 AM – 12:30 PM', room: 'Block B — Hall 102', maxMarks: 50, instructions: 'Maintain 75% attendance or submit condonation approval before Jan 10.' },
    { id: 'ex-4', subjectId: 'sub-ai', examType: 'Online', date: '2027-01-08', time: '02:00 PM – 03:00 PM', room: 'Remote / Lab-301', maxMarks: 25, instructions: 'Timed open-browser assessment inside the Quiz portal. Single attempt only.' },
    { id: 'ex-5', subjectId: 'sub-dslab', examType: 'Supplementary', date: '2027-02-02', time: '10:00 AM – 01:00 PM', room: 'Lab-301', maxMarks: 50, instructions: 'Open for students clearing prior semester backlog records.' },
  ];

  const quizzes: Quiz[] = [
    {
      id: 'qz-1',
      title: 'Graphs & Shortest Path Fundamentals',
      subjectId: 'sub-ds',
      createdBy: 'usr-fac-1',
      durationMinutes: 5,
      dueDate: '2027-01-06',
      questions: [
        {
          id: 'q1',
          type: 'mcq',
          prompt: 'Which data structure is primarily used in Breadth-First Search (BFS)?',
          options: ['Stack', 'Queue', 'Min-Heap', 'Disjoint Set'],
          correctIndex: 1,
        },
        {
          id: 'q2',
          type: 'true_false',
          prompt: 'Dijkstra’s algorithm always produces correct shortest paths when edges have negative weights.',
          options: ['True', 'False'],
          correctIndex: 1,
        },
        {
          id: 'q3',
          type: 'mcq',
          prompt: 'What is the worst-case time complexity of searching in a balanced AVL tree with n nodes?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
          correctIndex: 1,
        },
        {
          id: 'q4',
          type: 'mcq',
          prompt: 'Which traversal of a Binary Search Tree yields keys in sorted ascending order?',
          options: ['Pre-order', 'Post-order', 'In-order', 'Level-order'],
          correctIndex: 2,
        },
      ],
    },
    {
      id: 'qz-2',
      title: 'Heuristic Search & Responsible AI',
      subjectId: 'sub-ai',
      createdBy: 'usr-fac-1',
      durationMinutes: 4,
      dueDate: '2027-01-09',
      questions: [
        {
          id: 'q2-1',
          type: 'mcq',
          prompt: 'In A* search, the evaluation function f(n) is defined as:',
          options: ['g(n) - h(n)', 'g(n) + h(n)', 'h(n) / g(n)', 'max(g(n), h(n))'],
          correctIndex: 1,
        },
        {
          id: 'q2-2',
          type: 'true_false',
          prompt: 'An admissible heuristic never overestimates the true cost to reach the goal.',
          options: ['True', 'False'],
          correctIndex: 0,
        },
        {
          id: 'q2-3',
          type: 'mcq',
          prompt: 'What is a key safeguard when deploying AI for student attendance alerts?',
          options: [
            'Hide criteria from students',
            'Keep human advisor review in the loop',
            'Expose full student data publicly',
            'Disable appeal options',
          ],
          correctIndex: 1,
        },
      ],
    },
  ];

  const assignments: Assignment[] = [
    {
      id: 'asg-1',
      title: 'Graph Routing Implementation in Python',
      subjectId: 'sub-ds',
      facultyId: 'usr-fac-1',
      description: 'Implement Dijkstra’s shortest path algorithm over a weighted campus map graph. Include complexity analysis and 3 test cases.',
      dueDate: '2027-01-04',
      maxMarks: 10,
      attachmentName: 'CS301_Assignment3_Brief.pdf',
    },
    {
      id: 'asg-2',
      title: 'BCNF Normalization Case Study',
      subjectId: 'sub-dbms',
      facultyId: 'usr-fac-2',
      description: 'Normalize a given university course-registration schema from UNF to BCNF and justify lossless join preservation.',
      dueDate: '2027-01-07',
      maxMarks: 10,
      attachmentName: 'CS302_Schema_Exercise.pdf',
    },
    {
      id: 'asg-3',
      title: 'Ethical Impact Reflection: Campus AI',
      subjectId: 'sub-ai',
      facultyId: 'usr-fac-1',
      description: 'Write a 2-page brief evaluating privacy, bias, and transparency trade-offs for an automated academic early-warning tool.',
      dueDate: '2026-12-26',
      maxMarks: 10,
      attachmentName: 'AI304_Ethics_Rubric.pdf',
    },
  ];

  const submissions: AssignmentSubmission[] = [
    {
      id: 'subm-1',
      assignmentId: 'asg-3',
      studentId: 'usr-stu-1',
      fileName: 'Riya_Sharma_AI_Ethics_Brief.pdf',
      fileType: 'application/pdf',
      notes: 'Includes stakeholder analysis table and consent workflow diagram.',
      submittedAt: '2026-12-25',
      status: 'Graded',
      marksAwarded: 9.5,
      feedback: 'Thoughtful analysis of human-in-the-loop safeguards and anonymization.',
    },
    {
      id: 'subm-2',
      assignmentId: 'asg-1',
      studentId: 'usr-stu-2',
      fileName: 'Kabir_Dijkstra_Report.pdf',
      fileType: 'application/pdf',
      notes: 'Submitted with benchmark timings on 100-node graph.',
      submittedAt: '2026-12-28',
      status: 'Submitted',
    },
  ];

  const fees: FeeItem[] = [
    { id: 'fee-1', studentId: 'usr-stu-1', category: 'Tuition', title: 'Semester 3 Tuition Fee', semester: 3, amount: 42500, dueDate: '2026-10-15', status: 'Paid', paidAt: '2026-10-10', paymentId: 'pay-1' },
    { id: 'fee-2', studentId: 'usr-stu-1', category: 'Examination', title: 'Semester 3 Examination Fee', semester: 3, amount: 2800, dueDate: '2027-01-05', status: 'Pending' },
    { id: 'fee-3', studentId: 'usr-stu-1', category: 'Hostel', title: 'Emerald Block Hostel — Q3 Installment', semester: 3, amount: 18500, dueDate: '2027-01-10', status: 'Pending' },
    { id: 'fee-4', studentId: 'usr-stu-1', category: 'Transport', title: 'Bus Route R-04 Semester Pass', semester: 3, amount: 6500, dueDate: '2026-11-01', status: 'Paid', paidAt: '2026-10-28', paymentId: 'pay-2' },
    { id: 'fee-5', studentId: 'usr-stu-1', category: 'University Charges', title: 'Library & Digital Lab Access Fee', semester: 3, amount: 1500, dueDate: '2027-01-12', status: 'Pending' },

    { id: 'fee-6', studentId: 'usr-stu-2', category: 'Tuition', title: 'Semester 3 Tuition Fee', semester: 3, amount: 42500, dueDate: '2027-01-05', status: 'Pending' },
    { id: 'fee-7', studentId: 'usr-stu-3', category: 'Tuition', title: 'Semester 3 Tuition Fee', semester: 3, amount: 44000, dueDate: '2026-10-15', status: 'Paid', paidAt: '2026-10-12', paymentId: 'pay-3' },
  ];

  const payments: PaymentRecord[] = [
    { id: 'pay-1', receiptNo: 'RCP-2026-0841', studentId: 'usr-stu-1', feeItemIds: ['fee-1'], amount: 42500, method: 'UPI', referenceId: 'UPI62910482910', status: 'Verified', paidAt: '2026-10-10T10:14:00Z', payerHint: 'riya***@okaxis' },
    { id: 'pay-2', receiptNo: 'RCP-2026-0912', studentId: 'usr-stu-1', feeItemIds: ['fee-4'], amount: 6500, method: 'Net Banking', referenceId: 'NB9928172635', status: 'Verified', paidAt: '2026-10-28T15:40:00Z', payerHint: 'HDFC Retail' },
    { id: 'pay-3', receiptNo: 'RCP-2026-0854', studentId: 'usr-stu-3', feeItemIds: ['fee-7'], amount: 44000, method: 'Credit Card', referenceId: 'CC4481092837', status: 'Verified', paidAt: '2026-10-12T12:05:00Z', payerHint: '•••• 4821' },
  ];

  const notifications: NotificationItem[] = [
    { id: 'ntf-1', title: 'Semester Exam Hall Tickets Available', message: 'Odd Semester 2026–27 hall tickets are now ready under Academics → Exams. Verify your seat number and report 20 minutes early.', category: 'Examination', targetRole: 'student', createdBy: 'Controller of Examinations', createdAt: '2026-12-28T10:00:00Z', readBy: [] },
    { id: 'ntf-2', title: 'Attendance Shortage Notice: Operating Systems', message: 'Your attendance in CS303 is below the 75% requirement. Please meet Prof. Vikram Hegde or submit medical documentation if applicable.', category: 'Attendance', targetRole: 'student', createdBy: 'Academic Cell', createdAt: '2026-12-27T14:30:00Z', readBy: [] },
    { id: 'ntf-3', title: 'Timetable Update: Tuesday Tutorial Room', message: 'CS301 Tuesday 10:15 AM tutorial has been moved from Room A-202 to Room A-204 for the rest of the semester.', category: 'Timetable', targetRole: 'all', createdBy: 'Dept. of CSE', createdAt: '2026-12-26T09:15:00Z', readBy: ['usr-stu-1'] },
    { id: 'ntf-4', title: 'Fee Payment Deadline Approaching', message: 'Semester 3 examination and library fees are due by January 5–12, 2027 to avoid late charges.', category: 'Fee', targetRole: 'student', createdBy: 'Accounts Office', createdAt: '2026-12-24T11:00:00Z', readBy: [] },
    { id: 'ntf-5', title: 'New Year Holiday Notice', message: 'Campus offices and regular lectures will remain closed on January 1, 2027. Library digital access stays online.', category: 'Holiday', targetRole: 'all', createdBy: 'Registrar Office', createdAt: '2026-12-23T16:45:00Z', readBy: ['usr-stu-1'] },
    { id: 'ntf-6', title: 'Emergency: Scheduled Power Backup Test', message: 'Blocks B & C will undergo a 20-minute generator failover test on Dec 30 at 06:30 AM. Save all lab work prior.', category: 'Emergency', targetRole: 'all', createdBy: 'Estate & Safety Office', createdAt: '2026-12-28T18:00:00Z', readBy: [] },
  ];

  const serviceRequests: ServiceRequest[] = [
    { id: 'srv-1', userId: 'usr-stu-1', type: 'Bonafide Certificate', title: 'Bank Scholarship Verification Letter', description: 'Needed for state merit scholarship renewal before January 15.', status: 'Approved', createdAt: '2026-12-18', adminNote: 'Signed copy ready at Registrar Counter 2.' },
    { id: 'srv-2', userId: 'usr-stu-1', type: 'Attendance Correction', title: 'CS303 — Dec 15 Session Correction', description: 'Attended the guest lecture during regular hour; attendance marked absent.', status: 'In Review', createdAt: '2026-12-26', meta: { subject: 'CS303', date: '2026-12-15' } },
    { id: 'srv-3', userId: 'usr-stu-1', type: 'Student Feedback', title: 'Lab computers in AI Studio need Python 3.12 update', description: 'Most systems work smoothly, and updating the virtual environment packages will save lab setup time.', status: 'Resolved', createdAt: '2026-12-21', meta: { ticketNo: 'FDB-2041', category: 'Library & Labs', rating: '4', department: 'CSE / AI Lab', anonymous: 'false' }, adminNote: 'IT Support updated the lab image across all 40 workstations.' },
    { id: 'srv-4', userId: 'usr-stu-1', type: 'Grievance', title: 'Delayed Wi-Fi access on Hostel Block B 2nd floor', description: 'Evening connectivity drops between 8 PM and 10 PM near rooms B-210 to B-220 during exam prep.', status: 'In Review', createdAt: '2026-12-27', meta: { ticketNo: 'GRV-1084', category: 'Hostel / Mess', priority: 'High', department: 'Hostel IT Desk', incidentDate: '2026-12-26', anonymous: 'false' }, adminNote: 'Network team scheduled an access point inspection for tomorrow morning.' },
  ];

  const queries: StudentQuery[] = [
    { id: 'qry-1', studentId: 'usr-stu-1', facultyId: 'usr-fac-1', subjectId: 'sub-ds', question: 'Should we use an adjacency list or adjacency matrix for Assignment 3?', reply: 'Use an adjacency list with a min-heap (priority queue) for O((V+E) log V) performance.', status: 'Answered', createdAt: '2026-12-24' },
    { id: 'qry-2', studentId: 'usr-stu-2', facultyId: 'usr-fac-1', subjectId: 'sub-ai', question: 'Will Unit 4 Responsible AI case studies be part of the online quiz?', status: 'Open', createdAt: '2026-12-28' },
  ];

  const libraryBooks: LibraryBook[] = [
    { id: 'bk-1', isbn: '978-0262046305', title: 'Introduction to Algorithms (4th Ed.)', author: 'Cormen, Leiserson, Rivest, Stein', category: 'Algorithms', format: 'Physical', totalCopies: 10, availableCopies: 4, shelfLocation: 'Rack CS-12' },
    { id: 'bk-2', isbn: '978-0134610993', title: 'Artificial Intelligence: A Modern Approach', author: 'Stuart Russell & Peter Norvig', category: 'AI & ML', format: 'Physical', totalCopies: 8, availableCopies: 2, shelfLocation: 'Rack AI-04' },
    { id: 'bk-3', isbn: '978-1260084504', title: 'Database System Concepts', author: 'Silberschatz, Korth, Sudarshan', category: 'Databases', format: 'Physical', totalCopies: 12, availableCopies: 7, shelfLocation: 'Rack CS-07' },
    { id: 'bk-4', isbn: '978-1119800361', title: 'Operating System Concepts (Digital)', author: 'Silberschatz, Galvin, Gagne', category: 'Systems', format: 'E-Book', totalCopies: 99, availableCopies: 99, shelfLocation: 'Digital Portal', downloadLabel: 'Open E-Book Reader' },
    { id: 'bk-5', isbn: '978-1492032649', title: 'Hands-On Machine Learning (Digital)', author: 'Aurélien Géron', category: 'AI & ML', format: 'E-Book', totalCopies: 99, availableCopies: 99, shelfLocation: 'Digital Portal', downloadLabel: 'Open E-Book Reader' },
    { id: 'bk-6', isbn: '978-0132350884', title: 'Clean Code', author: 'Robert C. Martin', category: 'Software Eng.', format: 'Physical', totalCopies: 6, availableCopies: 0, shelfLocation: 'Rack SE-02' },
  ];

  const libraryLoans: LibraryLoan[] = [
    { id: 'ln-1', bookId: 'bk-2', userId: 'usr-stu-1', borrowedAt: '2026-12-08', dueDate: '2026-12-22', status: 'Borrowed', fineAmount: 35 },
    { id: 'ln-2', bookId: 'bk-3', userId: 'usr-stu-1', borrowedAt: '2026-12-19', dueDate: '2027-01-02', status: 'Borrowed', fineAmount: 0 },
  ];

  const hostel: HostelInfo = {
    block: 'Emerald Residence — Block B',
    roomNumber: 'B-214',
    roomType: 'Twin Sharing (Attached Bath)',
    wardenName: 'Mr. Prakash Shetty',
    wardenPhone: '+91 98441 55200',
    annualFee: 74000,
    feeStatus: 'Pending',
    roommates: ['Ananya Verma (ECE, Sem 3)'],
    announcements: [
      'Hot water timings updated to 06:00 AM – 09:30 AM during winter season.',
      'Weekend night-out leave requests must be submitted by Friday 04:00 PM.',
    ],
    messMenu: [
      { day: 'Monday', breakfast: 'Idli, Vada & Sambar', lunch: 'Rice, Dal Tadka, Paneer Curry, Curd', dinner: 'Chapati, Veg Kurma, Jeera Rice' },
      { day: 'Tuesday', breakfast: 'Masala Dosa & Chutney', lunch: 'Bisibele Bath, Boondi, Salad', dinner: 'Phulka, Chana Masala, Pulao' },
      { day: 'Wednesday', breakfast: 'Pongal & Chutney', lunch: 'Rice, Rasam, Aloo Gobi, Buttermilk', dinner: 'Paratha, Dal Makhani, Sweet' },
      { day: 'Thursday', breakfast: 'Upma & Kesari Bath', lunch: 'Curd Rice, Lemon Rice, Fryums', dinner: 'Chapati, Mix Veg, Khichdi' },
      { day: 'Friday', breakfast: 'Puri & Potato Saagu', lunch: 'Rice, Sambar, Beans Palya, Curd', dinner: 'Veg Fried Rice & Manchurian' },
      { day: 'Saturday', breakfast: 'Set Dosa & Chutney', lunch: 'Ragi Mudde, Sambar, Rice', dinner: 'Chapati, Kadai Paneer, Rice' },
    ],
  };

  const transportRoutes: TransportRoute[] = [
    {
      id: 'rt-1',
      routeCode: 'R-04',
      name: 'Indiranagar – Knowledge Park Express',
      driverName: 'Suresh Kumar',
      driverPhone: '+91 99001 44120',
      vehicleNo: 'KA-01-MU-4024',
      annualFee: 13000,
      status: 'On Time',
      currentStopIndex: 2,
      stops: [
        { name: 'Indiranagar Metro', time: '07:20 AM' },
        { name: 'Domlur Flyover', time: '07:32 AM' },
        { name: 'Koramangala Water Tank', time: '07:45 AM' },
        { name: 'Silk Board Junction', time: '08:00 AM' },
        { name: 'Meridian Main Gate', time: '08:40 AM' },
      ],
      announcement: 'Evening return bus departs Bay 4 promptly at 04:45 PM.',
    },
    {
      id: 'rt-2',
      routeCode: 'R-07',
      name: 'Malleswaram – Campus Shuttle',
      driverName: 'Mahesh Naik',
      driverPhone: '+91 99001 44881',
      vehicleNo: 'KA-01-MU-4081',
      annualFee: 13000,
      status: 'Delayed 10m',
      currentStopIndex: 1,
      stops: [
        { name: 'Malleswaram 8th Cross', time: '07:15 AM' },
        { name: 'Hebbal Ring Road', time: '07:35 AM' },
        { name: 'Yelahanka New Town', time: '07:55 AM' },
        { name: 'Meridian Main Gate', time: '08:45 AM' },
      ],
      announcement: 'Mild congestion near Hebbal flyover; arriving ~10 minutes late.',
    },
  ];

  const academicCalendar: AcademicEvent[] = [
    { id: 'cal-1', date: '2027-01-01', title: 'New Year Holiday', type: 'Holiday' },
    { id: 'cal-2', date: '2027-01-04', title: 'CS301 Assignment Submission Deadline', type: 'Academic' },
    { id: 'cal-3', date: '2027-01-08', title: 'AI304 Online Assessment Window', type: 'Exam' },
    { id: 'cal-4', date: '2027-01-12', title: 'Semester Examinations Commence', type: 'Exam' },
    { id: 'cal-5', date: '2027-01-26', title: 'Republic Day Celebration', type: 'Holiday' },
    { id: 'cal-6', date: '2027-02-08', title: 'Annual Tech & Cultural Symposium', type: 'Event' },
  ];

  return {
    config,
    users,
    departments,
    subjects,
    timetable,
    attendance,
    marks,
    exams,
    quizzes,
    quizAttempts: [],
    assignments,
    submissions,
    fees,
    payments,
    notifications,
    serviceRequests,
    queries,
    libraryBooks,
    libraryLoans,
    hostel,
    transportRoutes,
    academicCalendar,
    otpStore: {},
  };
}

export const db: ErpDatabase = buildInitialDb();

export function toPublicUser(user: ErpUser): PublicUser {
  const { passwordHash: _omit, ...rest } = user;
  return rest;
}

export function getUserById(id: string): ErpUser | undefined {
  return db.users.find((u) => u.id === id);
}

export function findUserByIdentifier(identifier: string): ErpUser | undefined {
  const q = identifier.trim().toLowerCase();
  if (!q) return undefined;
  return db.users.find(
    (u) =>
      u.universityId.toLowerCase() === q ||
      u.email.toLowerCase() === q ||
      u.phone.replace(/\s+/g, '') === q.replace(/\s+/g, '')
  );
}

export function calculateAttendancePct(records: AttendanceRecord[]): number {
  if (records.length === 0) return 0;
  const present = records.filter((r) => r.status === 'present' || r.status === 'late').length;
  return Number(((present / records.length) * 100).toFixed(1));
}

export function calculateSgpa(studentMarks: MarkRecord[], subjects: Subject[]): number {
  let weighted = 0;
  let creditsSum = 0;
  for (const m of studentMarks) {
    const sub = subjects.find((s) => s.id === m.subjectId);
    const credits = sub?.credits ?? 3;
    weighted += m.gradePoints * credits;
    creditsSum += credits;
  }
  return creditsSum > 0 ? Number((weighted / creditsSum).toFixed(2)) : 0;
}

export function generateOtp(key: string, targetUserId?: string): string {
  const code = String(crypto.randomInt(100000, 999999));
  db.otpStore[key.toLowerCase()] = {
    code,
    expiresAt: Date.now() + 5 * 60 * 1000,
    targetUserId,
  };
  return code;
}

export function verifyOtp(key: string, code: string): { ok: boolean; targetUserId?: string } {
  const entry = db.otpStore[key.toLowerCase()];
  if (!entry) return { ok: false };
  if (Date.now() > entry.expiresAt) {
    delete db.otpStore[key.toLowerCase()];
    return { ok: false };
  }
  const a = Buffer.from(entry.code);
  const b = Buffer.from(code.trim());
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false };
  }
  delete db.otpStore[key.toLowerCase()];
  return { ok: true, targetUserId: entry.targetUserId };
}

export function resetDemoRoleUser(role: ErpRole): ErpUser | undefined {
  return db.users.find((u) => u.role === role && u.active);
}
