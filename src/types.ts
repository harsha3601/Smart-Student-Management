export type UserRole = 'student' | 'faculty' | 'admin';

export type NavSection =
  | 'overview'
  | 'chatbot'
  | 'academic'
  | 'content'
  | 'career'
  | 'students'
  | 'attendance'
  | 'feedback'
  | 'events'
  | 'resources'
  | 'responsible-ai'
  | 'pbl-hub';

export interface StudentMarks {
  introAI: number;
  python: number;
  maths: number;
  dataStructures: number;
  digitalLogic: number;
}

export interface StudentRecord {
  id: string;
  usn: string;
  name: string;
  department: 'AI & ML' | 'CSE' | 'Data Science' | 'ISE' | 'ECE';
  semester: number;
  email: string;
  marks: StudentMarks;
  classesHeld: number;
  classesAttended: number;
  advisor: string;
  todayStatus?: 'present' | 'absent' | 'late';
}

export type EventCategory = 'Workshop' | 'Symposium' | 'Hackathon' | 'Seminar' | 'Placement' | 'Cultural';

export interface CampusEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  time: string;
  venue: string;
  organizer: string;
  description: string;
  capacity: number;
  registered: number;
  isRegisteredByUser?: boolean;
  announcementDraft?: string;
}

export type ResourceType = 'Classroom' | 'Lab' | 'Equipment' | 'Hall';
export type ResourceStatus = 'Available' | 'Booked' | 'Maintenance';

export interface CampusResource {
  id: string;
  code: string;
  name: string;
  type: ResourceType;
  building: string;
  capacityOrUnits: string;
  status: ResourceStatus;
  bookedBy?: string;
  nextSlot?: string;
}

export type FeedbackCategory = 'Academics' | 'Labs & IT' | 'Infrastructure' | 'Library' | 'Hostel & Dining' | 'Placement';

export interface FeedbackEntry {
  id: string;
  studentLabel: string;
  department: string;
  category: FeedbackCategory;
  rating: number;
  comment: string;
  date: string;
}

export interface ContributionMember {
  id: string;
  name: string;
  usn: string;
  role: string;
  contribution: string;
  percentage: number;
  signature: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface CampusDataState {
  students: StudentRecord[];
  events: CampusEvent[];
  resources: CampusResource[];
  feedback: FeedbackEntry[];
  team: ContributionMember[];
  responsibleChecks: Record<string, boolean>;
}
