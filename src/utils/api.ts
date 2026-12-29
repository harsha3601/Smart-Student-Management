export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}.`);
  }
  return data;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function buildCampusContextSummary(params: {
  studentsCount: number;
  avgMarks: number;
  avgAttendance: number;
  lowAttendanceNames: string[];
  events: Array<{ title: string; date: string; time: string; venue: string; registered: number; capacity: number }>;
  resources: Array<{ name: string; code: string; type: string; status: string; nextSlot?: string }>;
  feedbackCount: number;
  avgRating: number;
}): string {
  const eventLines = params.events
    .map((e) => `- ${e.title} (${e.date}, ${e.time}) at ${e.venue} [${e.registered}/${e.capacity} registered]`)
    .join('\n');
  const resourceLines = params.resources
    .map((r) => `- ${r.code} ${r.name} (${r.type}): ${r.status}${r.nextSlot ? `, next slot: ${r.nextSlot}` : ''}`)
    .join('\n');

  return `Institution: GM University, P. B. Road, Davanagere - 577 006, Karnataka, India
Course: UG26AI1101 Introduction to AI (Semester 1, 14 Weeks, 40 Marks PBL)
Attendance Eligibility Rule: Minimum 75% attendance required to appear for semester exams. 65-74% is Warning; below 65% is Critical.
Cohort Snapshot: ${params.studentsCount} active students tracked | Average Marks: ${params.avgMarks}% | Average Attendance: ${params.avgAttendance}%
Low Attendance Count: ${params.lowAttendanceNames.length} students below 75% (anonymized count only in chatbot unless advisor checks Attendance Tracker)
Feedback Summary: ${params.feedbackCount} submissions | Average Rating: ${params.avgRating}/5.0

Upcoming Events:
${eventLines}

Campus Resources:
${resourceLines}`;
}
