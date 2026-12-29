import { useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { downloadTextFile, postJson } from '../utils/api';
import { ErrorBanner } from './BrandMark';
import { MarkdownView } from './MarkdownView';

type StudyMode = 'notes' | 'summary' | 'practice' | 'quiz';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuizData {
  title: string;
  questions: QuizQuestion[];
}

const MODE_LABELS: Array<{ id: StudyMode; label: string }> = [
  { id: 'notes', label: 'Lecture Notes' },
  { id: 'summary', label: 'Summary' },
  { id: 'practice', label: 'Practice Questions' },
  { id: 'quiz', label: 'Interactive Quiz' },
];

export function AcademicAssistant() {
  const [mode, setMode] = useState<StudyMode>('notes');
  const [subject, setSubject] = useState('Introduction to AI (UG26AI1101)');
  const [topic, setTopic] = useState('Heuristic Search Algorithms (A* and Greedy Best-First Search)');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [count, setCount] = useState(5);
  const [sourceText, setSourceText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outputText, setOutputText] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    setQuizSubmitted(false);
    setSelectedAnswers({});

    try {
      const res = await postJson<{ mode: StudyMode; content?: string; quiz?: QuizData }>(
        '/api/ai/academic',
        {
          mode,
          subject,
          topic,
          difficulty,
          sourceText,
          count,
        }
      );

      if (res.mode === 'quiz' && res.quiz) {
        setQuiz(res.quiz);
        setOutputText(null);
      } else {
        setOutputText(res.content || '');
        setQuiz(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate study material.');
    } finally {
      setLoading(false);
    }
  };

  const quizScore = quiz
    ? quiz.questions.reduce(
        (total, q, idx) => total + (selectedAnswers[idx] === q.correctIndex ? 1 : 0),
        0
      )
    : 0;

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Academic Assistance</h1>
        <p className="text-sm text-slate-600 mt-1">
          Generate structured study notes, concise summaries, exam practice questions, or self-graded quizzes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-700 mb-2">Study Format</p>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md">
              {MODE_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`px-3 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    mode === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ac-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
              Subject / Course
            </label>
            <select
              id="ac-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            >
              <option>Introduction to AI (UG26AI1101)</option>
              <option>Python Programming</option>
              <option>Engineering Mathematics</option>
              <option>Data Structures</option>
              <option>Digital Logic Design</option>
            </select>
          </div>

          <div>
            <label htmlFor="ac-topic" className="block text-xs font-medium text-slate-700 mb-1.5">
              Topic
            </label>
            <input
              id="ac-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Decision Trees, BFS vs DFS, Linear Regression"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ac-diff" className="block text-xs font-medium text-slate-700 mb-1.5">
                Difficulty
              </label>
              <select
                id="ac-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
              >
                <option>Foundational</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>

            {(mode === 'quiz' || mode === 'practice') && (
              <div>
                <label htmlFor="ac-count" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Questions
                </label>
                <select
                  id="ac-count"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700 font-mono"
                >
                  <option value={3}>3</option>
                  <option value={5}>5</option>
                  <option value={7}>7</option>
                  <option value={10}>10</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="ac-source" className="block text-xs font-medium text-slate-700 mb-1.5">
              Optional Reference Text / Lecture Notes
            </label>
            <textarea
              id="ac-source"
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste syllabus bullets or classroom notes to summarize or turn into questions..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 focus:border-maroon-700"
            />
          </div>

          <button
            type="button"
            disabled={loading || (!topic.trim() && !sourceText.trim())}
            onClick={handleGenerate}
            className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            {loading
              ? 'Generating study material...'
              : `Generate ${MODE_LABELS.find((m) => m.id === mode)?.label}`}
          </button>
        </section>

        {/* Output Column */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 min-h-[420px]">
          {error && (
            <div className="mb-4">
              <ErrorBanner message={error} onRetry={handleGenerate} />
            </div>
          )}

          {loading ? (
            <div className="space-y-4 py-6" aria-busy="true">
              <div className="h-6 w-2/3 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-4/5 bg-slate-100 rounded animate-pulse" />
              <div className="h-24 w-full bg-slate-100 rounded animate-pulse mt-6" />
            </div>
          ) : quiz ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{quiz.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {subject} · {difficulty} · {quiz.questions.length} questions
                  </p>
                </div>
                {quizSubmitted && (
                  <p className="text-sm font-mono font-semibold tabular-nums text-maroon-800">
                    Score: {quizScore} / {quiz.questions.length}
                  </p>
                )}
              </div>

              <div className="space-y-5">
                {quiz.questions.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  return (
                    <div key={qIdx} className="pb-5 border-b border-slate-100 last:border-0 last:pb-0">
                      <p className="text-sm font-medium text-slate-900 mb-3">
                        <span className="font-mono text-slate-400 mr-2">{qIdx + 1}.</span>
                        {q.question}
                      </p>
                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = chosen === oIdx;
                          const isCorrect = oIdx === q.correctIndex;
                          let styleClass =
                            'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100';
                          if (quizSubmitted) {
                            if (isCorrect) {
                              styleClass = 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium';
                            } else if (isSelected && !isCorrect) {
                              styleClass = 'bg-red-50 border-red-300 text-red-950';
                            } else {
                              styleClass = 'bg-white border-slate-200 text-slate-500';
                            }
                          } else if (isSelected) {
                            styleClass = 'bg-maroon-50 border-maroon-700 text-maroon-950 font-medium';
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                              }
                              className={`w-full text-left px-3.5 py-2.5 text-sm border rounded-md transition-colors cursor-pointer disabled:cursor-default ${styleClass}`}
                            >
                              <span className="font-mono text-xs mr-2 opacity-70">
                                {String.fromCharCode(65 + oIdx)}.
                              </span>
                              {opt}
                              {quizSubmitted && isCorrect && (
                                <span className="ml-2 text-xs font-medium text-emerald-800">
                                  (Correct answer)
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="mt-2.5 text-xs leading-relaxed text-slate-600 bg-slate-50 px-3 py-2 rounded">
                          <span className="font-semibold text-slate-800">Explanation: </span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                {!quizSubmitted ? (
                  <button
                    type="button"
                    disabled={Object.keys(selectedAnswers).length < quiz.questions.length}
                    onClick={() => setQuizSubmitted(true)}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-maroon-800 hover:bg-maroon-900 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                  >
                    Submit Quiz
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAnswers({});
                      setQuizSubmitted(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retake Quiz
                  </button>
                )}
              </div>
            </div>
          ) : outputText ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{topic || 'Generated Study Material'}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {subject} · {difficulty}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `gmu-${mode}-${Date.now()}.md`,
                        outputText,
                        'text/markdown;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                </div>
              </div>
              <MarkdownView content={outputText} />
            </div>
          ) : (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <p className="text-base font-semibold text-slate-900">Ready to prepare study material</p>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm">
                Select a format on the left, enter a topic or paste your lecture notes, and click Generate.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
