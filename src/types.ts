export type ExamName = 'অর্ধবার্ষিক' | 'বার্ষিক' | 'প্রাক-নির্বাচনী' | 'নির্বাচনী';

export type Department = 'বিজ্ঞান' | 'মানবিক' | 'ব্যবসায় শিক্ষা';

export type FourthSubject =
  | 'জীববিজ্ঞান'
  | 'গণিত'
  | 'কৃষিশিক্ষা'
  | 'সংস্কৃত'
  | 'ভূগোল'
  | 'যুক্তিবিদ্যা'
  | 'অর্থনীতি'
  | 'সমাজকর্ম'
  | 'পৌরনীতি ও সুশাসন';

export interface SubjectMark {
  code: string;
  name: string;
  isCompulsory?: boolean;
  isFourth?: boolean;
  marksObtained?: number;
  totalMarks?: number;
}

export interface StudentRecord {
  id: string;
  examName?: ExamName;
  session: string;
  year?: string;
  studentName: string;
  department: Department;
  classRoll: string;
  regNo: string;
  compulsorySubjects: string[];
  groupSubjects: string[];
  fourthSubject: FourthSubject;
  subjectMarks?: Record<string, number>;
  createdAt: string;
}
