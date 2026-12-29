import { useState } from 'react';
import { INTEREST_OPTIONS, SKILL_OPTIONS } from '../data/seed';
import { postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';

interface CareerRecommendation {
  role: string;
  fitReason: string;
  matchLevel: string;
  entrySalaryIndia: string;
  keySkillsToBuild: string[];
  recommendedProjects: string[];
  certifications: string[];
}

interface CareerResponse {
  profileSummary: string;
  recommendations: CareerRecommendation[];
  next90Days: string[];
}

export function CareerGuidance() {
  const [branch, setBranch] = useState('AI & Machine Learning');
  const [semester, setSemester] = useState('Semester 1');
  const [skills, setSkills] = useState<string[]>(['Python', 'Statistics & Math']);
  const [interests, setInterests] = useState<string[]>(['Artificial Intelligence', 'Data Science & Analytics']);
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CareerResponse | null>(null);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleAnalyze = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await postJson<{ guidance: CareerResponse }>('/api/ai/career', {
        branch,
        semester,
        skills,
        interests,
        goal,
      });
      setResult(res.guidance);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate career guidance.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Career Guidance</h1>
        <p className="text-sm text-slate-600 mt-1">
          Select your current skills and interests to receive tailored career tracks, starter projects, and a 90-day roadmap.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="car-branch" className="block text-xs font-medium text-slate-700 mb-1.5">
              Department / Branch
            </label>
            <select
              id="car-branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            >
              <option>AI & Machine Learning</option>
              <option>Computer Science & Engineering</option>
              <option>Data Science</option>
              <option>Information Science & Engineering</option>
              <option>Electronics & Communication</option>
            </select>
          </div>
          <div>
            <label htmlFor="car-sem" className="block text-xs font-medium text-slate-700 mb-1.5">
              Current Semester
            </label>
            <select
              id="car-sem"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            >
              <option>Semester 1</option>
              <option>Semester 2</option>
              <option>Semester 3</option>
              <option>Semester 4</option>
              <option>Semester 5–6</option>
              <option>Semester 7–8</option>
            </select>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-700 mb-2">
            Current Skills ({skills.length} selected)
          </p>
          <div className="flex flex-wrap gap-2">
            {SKILL_OPTIONS.map((skill) => {
              const active = skills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleItem(skills, skill, setSkills)}
                  className={`px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-maroon-800 border-maroon-800 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-700 mb-2">
            Areas of Interest ({interests.length} selected)
          </p>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((interest) => {
              const active = interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleItem(interests, interest, setInterests)}
                  className={`px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="car-goal" className="block text-xs font-medium text-slate-700 mb-1.5">
            Optional Personal Goal or Constraint
          </label>
          <input
            id="car-goal"
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Aiming for internships in Bengaluru or higher studies in applied AI"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={loading || (skills.length === 0 && interests.length === 0 && !goal.trim())}
            onClick={handleAnalyze}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            {loading ? 'Generating career pathways...' : 'Get Career Recommendations'}
          </button>
        </div>

        {error && <ErrorBanner message={error} onRetry={handleAnalyze} />}
      </section>

      {result && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-semibold text-slate-900">Advisor Summary</h2>
            <p className="text-sm leading-relaxed text-slate-600 mt-1.5">{result.profileSummary}</p>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.recommendations.map((rec, idx) => (
              <article key={idx} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">{rec.role}</h3>
                  <span className="text-xs font-medium text-maroon-800 shrink-0">{rec.matchLevel}</span>
                </div>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  Indicative entry range (India): {rec.entrySalaryIndia}
                </p>
                <p className="text-sm leading-relaxed text-slate-600">{rec.fitReason}</p>

                <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-800">Skills to build: </span>
                    <span className="text-slate-600">{rec.keySkillsToBuild.join(', ')}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Starter projects: </span>
                    <span className="text-slate-600">{rec.recommendedProjects.join(' · ')}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Certifications: </span>
                    <span className="text-slate-600">{rec.certifications.join(', ')}</span>
                  </div>
                </div>
              </article>
            ))}
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Recommended Next 90 Days</h2>
            <ol className="list-decimal pl-5 space-y-2 text-sm text-slate-700">
              {result.next90Days.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}
