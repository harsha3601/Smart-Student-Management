import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { erpRouter } from './server/erpRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const MODEL = 'gemini-helium';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'Gemini API key is not configured. Please check Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key was rejected or lacks permission. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI service rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while contacting the AI service.',
  };
}

function extractJson<T>(text: string | undefined, fallbackMsg: string): T {
  const cleaned = (text ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error(fallbackMsg);
  }
  return JSON.parse(cleaned) as T;
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use('/api/erp', erpRouter);

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'gmu-smart-campus' });
});

// 1. Campus AI Chatbot
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { messages, campusContext, role } = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      campusContext?: string;
      role?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Please enter a message to ask the campus assistant.' });
    }

    const ai = getClient();
    const trimmed = messages.slice(-12);
    const transcript = trimmed
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content).slice(0, 2000)}`)
      .join('\n\n');

    const systemInstruction = `You are the official GM University Smart Campus Assistant (P. B. Road, Davanagere - 577 006, Karnataka, India).
Course context: UG26AI1101 Introduction to AI (Semester 1, 14 Weeks, 40 Marks PBL).
Active user perspective: ${role || 'student'}.

Use the live campus snapshot below to answer questions accurately about students, attendance rules (minimum 75% required for exam eligibility), upcoming events, campus resources/labs, academic policies, and faculty/administrative workflows.
If information is not in the snapshot, provide helpful, realistic guidance appropriate to a university smart campus and note clearly when a student should confirm with the department office or faculty advisor.
Keep responses clear, concise, structured with short paragraphs or bullet points (no excessive markdown symbols), and uphold responsible AI principles (never expose sensitive private student data unnecessarily; remind users to verify critical academic or administrative decisions).

LIVE CAMPUS SNAPSHOT:
${String(campusContext ?? 'No additional context provided.').slice(0, 6000)}`;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `${transcript}\n\nRespond to the latest User message helpfully and concisely.`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'The assistant returned an empty response. Please try again.' });
    }
    return res.json({ reply });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

// 2. Academic Assistance (Notes, Summaries, Practice Questions, Interactive Quiz)
app.post('/api/ai/academic', async (req: Request, res: Response) => {
  try {
    const { mode, subject, topic, difficulty, sourceText, count } = req.body as {
      mode?: 'notes' | 'summary' | 'practice' | 'quiz';
      subject?: string;
      topic?: string;
      difficulty?: string;
      sourceText?: string;
      count?: number;
    };

    if (!topic?.trim() && !sourceText?.trim()) {
      return res.status(400).json({ error: 'Please provide a topic or study text.' });
    }

    const ai = getClient();
    const qCount = Math.min(Math.max(Number(count) || 5, 3), 10);

    if (mode === 'quiz') {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `Create a ${qCount}-question multiple-choice quiz for a university course.
Subject: ${subject || 'Introduction to AI (UG26AI1101)'}
Topic: ${topic || 'Provided study text'}
Difficulty: ${difficulty || 'Intermediate'}
${sourceText ? `Source Material:\n${String(sourceText).slice(0, 4500)}` : ''}`,
        system_instruction:
          'You are a university professor crafting rigorous, fair, conceptually clear multiple-choice questions with 4 distinct options and a concise explanation for the correct answer.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
        store: false,
      });

      const quiz = extractJson<{
        title: string;
        questions: Array<{
          question: string;
          options: string[];
          correctIndex: number;
          explanation: string;
        }>;
      }>(interaction.output_text, 'Quiz generation returned empty output.');
      return res.json({ mode: 'quiz', quiz });
    }

    const modeInstructions: Record<string, string> = {
      notes:
        'Generate structured, exam-ready university lecture notes with: Overview, Core Concepts (numbered), Key Definitions, Real-World Example, and Quick Revision Takeaways.',
      summary:
        'Produce a crisp executive summary with: One-Sentence Essence, Key Points (5-7 bullets), Important Terminology, and Study Connections.',
      practice: `Generate ${qCount} university exam practice questions (mix of short-answer, conceptual reasoning, and applied scenario questions) along with clear grading hints / model answer outlines.`,
    };

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Subject: ${subject || 'Introduction to AI (UG26AI1101)'}
Topic: ${topic || 'Study Material'}
Difficulty: ${difficulty || 'Intermediate'}
${sourceText ? `Reference Notes:\n${String(sourceText).slice(0, 5000)}` : ''}`,
      system_instruction: `You are a supportive academic tutor at GM University. ${modeInstructions[mode || 'notes']} Write clean, well-structured plain prose and markdown headings (##, ###, bullet points). Do not use excessive emojis.`,
      store: false,
    });

    const content = interaction.output_text?.trim();
    if (!content) {
      return res.status(502).json({ error: 'Academic assistant returned empty output.' });
    }
    return res.json({ mode: mode || 'notes', content });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

// 3. AI Content Generation (Assignments, Announcements, Quizzes, Reports)
app.post('/api/ai/content', async (req: Request, res: Response) => {
  try {
    const { contentType, title, audience, tone, details } = req.body as {
      contentType?: 'assignment' | 'announcement' | 'quiz_sheet' | 'report';
      title?: string;
      audience?: string;
      tone?: string;
      details?: string;
    };

    if (!title?.trim()) {
      return res.status(400).json({ error: 'Please provide a title or prompt for the document.' });
    }

    const ai = getClient();
    const templates: Record<string, string> = {
      assignment:
        'Draft a formal GM University assignment sheet including Course Header (UG26AI1101 placeholder if unspecified), Title, Learning Objectives, Tasks/Problems, Submission Guidelines, and Evaluation Rubric.',
      announcement:
        'Draft a crisp campus event or administrative announcement with Headline, Date/Time/Venue placeholders where unspecified, Key Highlights, Who Should Attend, Registration Call-to-Action, and Contact Note.',
      quiz_sheet:
        'Draft a printable classroom quiz paper with Instructions, Part A (Objective/MCQ), Part B (Short Answer), and a clearly separated Faculty Answer Key at the bottom.',
      report:
        'Draft a structured institutional report with Title, Executive Summary, Key Observations/Findings, Data Interpretation Notes, Actionable Recommendations, and Conclusion.',
    };

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Document Type: ${contentType || 'announcement'}
Title / Subject: ${title}
Target Audience: ${audience || 'Students & Faculty'}
Tone: ${tone || 'Academic & Professional'}
Key Details / Requirements:\n${String(details || 'Use sensible GM University campus context.').slice(0, 4000)}`,
      system_instruction: `You are an administrative and academic communications writer for GM University, Davanagere. ${templates[contentType || 'announcement']} Use clean Markdown formatting with headings and tables where appropriate. Keep language precise, respectful, and ready to copy or print.`,
      store: false,
    });

    const content = interaction.output_text?.trim();
    if (!content) {
      return res.status(502).json({ error: 'Content generator returned empty output.' });
    }
    return res.json({ content });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

// 4. Career Guidance
app.post('/api/ai/career', async (req: Request, res: Response) => {
  try {
    const { branch, semester, skills, interests, goal } = req.body as {
      branch?: string;
      semester?: string;
      skills?: string[];
      interests?: string[];
      goal?: string;
    };

    if ((!skills || skills.length === 0) && (!interests || interests.length === 0) && !goal?.trim()) {
      return res.status(400).json({ error: 'Please select at least one skill, interest, or describe your goal.' });
    }

    const ai = getClient();
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Analyze this GM University engineering student profile and recommend 4 realistic, high-growth career pathways tailored to the Indian & global tech market:
Branch: ${branch || 'AI & Machine Learning'}
Semester: ${semester || 'Semester 1'}
Skills: ${(skills || []).join(', ') || 'Beginner foundations'}
Interests: ${(interests || []).join(', ') || 'Technology & problem solving'}
Career Goal / Notes: ${goal || 'Exploring options'}`,
      system_instruction:
        'You are an experienced university career advisor in Karnataka, India. Provide practical, encouraging, concrete career recommendations with specific skill gaps, starter projects, and relevant certifications.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            profileSummary: { type: 'string' },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  role: { type: 'string' },
                  fitReason: { type: 'string' },
                  matchLevel: { type: 'string' },
                  entrySalaryIndia: { type: 'string' },
                  keySkillsToBuild: { type: 'array', items: { type: 'string' } },
                  recommendedProjects: { type: 'array', items: { type: 'string' } },
                  certifications: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'role',
                  'fitReason',
                  'matchLevel',
                  'entrySalaryIndia',
                  'keySkillsToBuild',
                  'recommendedProjects',
                  'certifications',
                ],
              },
            },
            next90Days: { type: 'array', items: { type: 'string' } },
          },
          required: ['profileSummary', 'recommendations', 'next90Days'],
        },
      },
      store: false,
    });

    const guidance = extractJson<{
      profileSummary: string;
      recommendations: Array<{
        role: string;
        fitReason: string;
        matchLevel: string;
        entrySalaryIndia: string;
        keySkillsToBuild: string[];
        recommendedProjects: string[];
        certifications: string[];
      }>;
      next90Days: string[];
    }>(interaction.output_text, 'Career guidance returned empty output.');
    return res.json({ guidance });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

// 5. Feedback Analysis
app.post('/api/ai/analyze-feedback', async (req: Request, res: Response) => {
  try {
    const { entries } = req.body as {
      entries?: Array<{ category: string; rating: number; comment: string; sentiment?: string }>;
    };

    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'No feedback entries available to analyze.' });
    }

    const ai = getClient();
    const formatted = entries
      .slice(0, 50)
      .map((e, i) => `${i + 1}. [${e.category} | Rating ${e.rating}/5] ${e.comment}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Analyze the following student feedback entries collected from GM University:\n\n${formatted}`,
      system_instruction:
        'You are a university quality assurance analyst. Identify recurring issues objectively, measure sentiment breakdown accurately based on the provided text and ratings, highlight strengths, and propose concrete administrative action items.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: { type: 'string' },
            sentimentCounts: {
              type: 'object',
              properties: {
                positive: { type: 'integer' },
                neutral: { type: 'integer' },
                negative: { type: 'integer' },
              },
              required: ['positive', 'neutral', 'negative'],
            },
            commonIssues: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  theme: { type: 'string' },
                  category: { type: 'string' },
                  severity: { type: 'string' },
                  mentions: { type: 'integer' },
                  summary: { type: 'string' },
                },
                required: ['theme', 'category', 'severity', 'mentions', 'summary'],
              },
            },
            strengths: { type: 'array', items: { type: 'string' } },
            actionPlan: { type: 'array', items: { type: 'string' } },
          },
          required: ['executiveSummary', 'sentimentCounts', 'commonIssues', 'strengths', 'actionPlan'],
        },
      },
      store: false,
    });

    const analysis = extractJson<{
      executiveSummary: string;
      sentimentCounts: { positive: number; neutral: number; negative: number };
      commonIssues: Array<{
        theme: string;
        category: string;
        severity: string;
        mentions: number;
        summary: string;
      }>;
      strengths: string[];
      actionPlan: string[];
    }>(interaction.output_text, 'Feedback analysis returned empty output.');
    return res.json({ analysis });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

// 6. Performance & Attendance Analysis
app.post('/api/ai/analyze-performance', async (req: Request, res: Response) => {
  try {
    const { summary } = req.body as { summary?: Record<string, unknown> };
    if (!summary) {
      return res.status(400).json({ error: 'Student performance summary is required.' });
    }

    const ai = getClient();
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Analyze this anonymized cohort performance and attendance dataset from GM University:\n${JSON.stringify(summary, null, 2)}`,
      system_instruction:
        'You are an academic analytics specialist. Provide ethical, non-discriminatory, supportive academic insights focused on early intervention, mentoring, lab support, and attendance improvement. Avoid labeling students permanently.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overview: { type: 'string' },
            keyFindings: { type: 'array', items: { type: 'string' } },
            subjectBottlenecks: { type: 'array', items: { type: 'string' } },
            attendanceRiskSummary: { type: 'string' },
            recommendedInterventions: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'overview',
            'keyFindings',
            'subjectBottlenecks',
            'attendanceRiskSummary',
            'recommendedInterventions',
          ],
        },
      },
      store: false,
    });

    const insights = extractJson<{
      overview: string;
      keyFindings: string[];
      subjectBottlenecks: string[];
      attendanceRiskSummary: string;
      recommendedInterventions: string[];
    }>(interaction.output_text, 'Performance analysis returned empty output.');
    return res.json({ insights });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

// 7. Responsible AI Ethics & Bias Audit
app.post('/api/ai/ethics-audit', async (req: Request, res: Response) => {
  try {
    const { useCase, dataUsed } = req.body as { useCase?: string; dataUsed?: string };
    if (!useCase?.trim()) {
      return res.status(400).json({ error: 'Please describe the campus AI use case or prompt to review.' });
    }

    const ai = getClient();
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Conduct a Responsible AI review for the following university campus scenario:
Use Case / Prompt: ${useCase}
Data Involved: ${dataUsed || 'Not specified'}`,
      system_instruction:
        'You are a Responsible AI governance reviewer for higher education. Assess privacy, fairness/bias, academic integrity, transparency, and human-in-the-loop oversight. Return realistic, actionable safeguards.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            riskLevel: { type: 'string' },
            verdict: { type: 'string' },
            privacyRisks: { type: 'array', items: { type: 'string' } },
            biasAndFairness: { type: 'array', items: { type: 'string' } },
            safeguards: { type: 'array', items: { type: 'string' } },
            policyNote: { type: 'string' },
          },
          required: ['riskLevel', 'verdict', 'privacyRisks', 'biasAndFairness', 'safeguards', 'policyNote'],
        },
      },
      store: false,
    });

    const audit = extractJson<{
      riskLevel: string;
      verdict: string;
      privacyRisks: string[];
      biasAndFairness: string[];
      safeguards: string[];
      policyNote: string;
    }>(interaction.output_text, 'Ethics audit returned empty output.');
    return res.json({ audit });
  } catch (err) {
    const { status, message } = formatErrorMessage(err);
    return res.status(status).json({ error: message });
  }
});

async function startServer() {
  // Catch-all for unknown /api routes so they return JSON instead of HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');

  if (isProd || fs.existsSync(distIndex)) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );

    // Return 404 for missing static files (prevents MIME mismatch on stale hashed assets)
    app.get(/^\/assets\/.*/, (_req: Request, res: Response) => {
      res.status(404).type('text/plain').send('Asset not found');
    });

    app.get(/^(?!\/api).*/, (req: Request, res: Response) => {
      if (/\.[a-zA-Z0-9]{1,8}$/.test(req.path)) {
        return res.status(404).type('text/plain').send('File not found');
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(distIndex);
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UniSphere ERP running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
