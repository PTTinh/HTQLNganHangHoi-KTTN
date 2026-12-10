import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const args = process.argv.slice(2);
const arg = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
if (!args.includes('--confirm-staging') || !arg('--config')) {
  console.error('Usage: node scripts/loadtest/exam-rehearsal.mjs --config <private-manifest.json> --students 96 --seconds 600 --output <report.json> --confirm-staging');
  process.exit(1);
}
const config = JSON.parse(await readFile(arg('--config'), 'utf8'));
const count = Number(arg('--students', 96));
const seconds = Number(arg('--seconds', 600));
if (!Number.isInteger(count) || count < 1 || count > 96 || !Number.isFinite(seconds) || seconds < 30 || seconds > 7200) throw new Error('Invalid rehearsal size/duration');
if (config.students?.length < count || config.teachers?.length !== 2 || !config.admin) throw new Error('Manifest requires enough students, two teachers and one admin');
const base = new URL(config.base_url);
if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Invalid base URL');
const samples = new Map();
const errors = [];
const integrity = [];
const pendingObservations = new Map();
const monitorLag = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
let stop = false;

async function request(group, path, token, body, method = body ? 'POST' : 'GET') {
  const started = performance.now();
  let status = 'network';
  try {
    const response = await fetch(config.base_url.replace(/\/$/, '') + path, {
      method, signal: AbortSignal.timeout(15000),
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = response.status;
    const data = await response.json();
    if (!response.ok) throw new Error(`HTTP ${status}`);
    return data;
  } catch (error) {
    // Never log response bodies, credentials or bearer tokens.
    errors.push({ group, status });
    throw error;
  } finally {
    const list = samples.get(group) || [];
    list.push({ ms: performance.now() - started, status });
    samples.set(group, list);
  }
}

const login = async (account) => (await request('login', '/auth/login', null, { email: account.email, password: account.password })).access_token;
async function startParticipants(accounts, start) {
  const outcomes = await Promise.allSettled(accounts.map(start));
  return outcomes.filter((outcome) => outcome.status === 'fulfilled').map((outcome) => outcome.value);
}
const teacherSessions = await startParticipants(config.teachers, async (teacher) => ({ ...teacher, token: await login(teacher) }));
const [adminToken] = await startParticipants([config.admin], login);

const students = await startParticipants(config.students.slice(0, count), async (account, index) => {
  await sleep(index * 400); // Whole room logs in through this host/IP within a minute.
  const token = await login(account);
  const device = randomUUID();
  const [paper, repeat] = await Promise.all([0, 1].map(() => request('start', `/student/exams/${account.exam_id}/start`, token, { write_session_id: device })));
  if (paper.attempt_id !== repeat.attempt_id || JSON.stringify(paper.questions) !== JSON.stringify(repeat.questions)) integrity.push({ index, error: 'start-or-order-mismatch' });
  if (paper.total_questions !== 50) integrity.push({ index, error: 'paper-is-not-50-questions' });
  return { ...account, index, token, device, paper, versions: new Map(), expected: new Map(), pending: new Map(), saved: 0 };
});
const deadline = performance.now() + seconds * 1000;

async function monitor(teacher) {
  while (!stop) {
    const start = performance.now();
    for (const examId of teacher.exam_ids) {
      try {
        const data = await request('monitor', `/teacher/exams/${examId}/monitor?version=2`, teacher.token);
        for (const row of data.attempts) {
          const observations = pendingObservations.get(row.attempt_id) || [];
          const ready = observations.filter((item) => row.answers_revision >= item.revision);
          for (const item of ready) {
            // This is API visibility from client acknowledgement, not browser paint latency.
            monitorLag.push(performance.now() - item.ack);
          }
          pendingObservations.set(row.attempt_id, observations.filter((item) => row.answers_revision < item.revision));
        }
      } catch { /* Included in the final report. */ }
    }
    await sleep(3000 - (performance.now() - start));
  }
}

async function studentRun(student) {
  const { token, device, paper, index } = student;
  const prefix = `/student/attempts/${paper.attempt_id}`;
  let nextHeartbeat = performance.now() + Math.random() * 15000;
  let cursor = 0;
  let outageDone = false;
  let extensionDone = false;
  while (performance.now() < deadline) {
    const question = paper.questions[cursor % paper.questions.length];
    const option = question.options[cursor % question.options.length].id;
    const answer = { question_id: question.question_id, selected_option_id: option, is_flagged: cursor % 9 === 0, base_version: student.versions.get(question.question_id) || 0 };
    student.pending.set(question.question_id, answer);
    if (!outageDone && index % 12 === 0 && performance.now() > deadline - seconds * 700) {
      outageDone = true;
      await sleep(Math.min(60000, seconds * 250)); // Retain pending values, then resume sending.
    }
    try {
      const sent = [...student.pending.values()];
      const data = await request('save', `${prefix}/sync-answers`, token, { write_session_id: device, answers: sent }, 'PUT');
      if (data.conflicts?.length) integrity.push({ index, error: 'unexpected-version-conflict' });
      for (const item of sent) {
        if (typeof data.versions?.[item.question_id] === 'number') {
          student.versions.set(item.question_id, data.versions[item.question_id]);
          student.expected.set(item.question_id, item);
          student.pending.delete(item.question_id);
        }
      }
      const observations = pendingObservations.get(paper.attempt_id) || [];
      observations.push({ revision: data.answers_revision, ack: performance.now() });
      pendingObservations.set(paper.attempt_id, observations);
      student.saved++;
      if (performance.now() >= nextHeartbeat) {
        await request('heartbeat', `${prefix}/heartbeat`, token, { write_session_id: device, answers_revision: data.answers_revision });
        nextHeartbeat = performance.now() + 12500 + Math.random() * 5000;
      }
      if (index === 0 && !extensionDone && cursor > 2) {
        const owner = teacherSessions.find((teacher) => teacher.exam_ids.includes(student.exam_id));
        if (owner) await request('add-time', `/teacher/exams/${student.exam_id}/attempts/${paper.attempt_id}/add-time`, owner.token, { minutes: 5 });
        extensionDone = true;
      }
    } catch { /* Retry pending values with unchanged base versions. */ }
    cursor++;
    await sleep(2000 + Math.random() * 2000);
  }
  await sleep(3500); // Allow the last acknowledged change to appear in the monitor before submitting.
  try {
    const server = await request('reconcile', `${prefix}/heartbeat`, token, { write_session_id: device });
    for (const [id, expected] of student.expected) {
      const answer = server.answers?.find((item) => item.question_id === id);
      if (!answer || answer.selected_option_id !== expected.selected_option_id || answer.is_flagged !== expected.is_flagged) integrity.push({ index, error: 'acknowledged-answer-mismatch', question_id: id });
    }
    const sent = [...student.pending.values()];
    const result = await request('submit', `${prefix}/submit`, token, { write_session_id: device, answers: sent });
    const repeated = await request('submit-repeat', `${prefix}/submit`, token, { write_session_id: device, answers: sent });
    const receipt = result.result || result;
    if (receipt.attempt_id !== repeated.attempt_id || receipt.submitted_at !== repeated.submitted_at) integrity.push({ index, error: 'submission-receipt-mismatch' });
    const owner = teacherSessions.find((teacher) => teacher.exam_ids.includes(student.exam_id));
    if (!owner) integrity.push({ index, error: 'missing-proctor-for-reconciliation' });
    else {
      const detail = await request('grade-reconcile', `/teacher/exams/${student.exam_id}/attempts/${paper.attempt_id}`, owner.token);
      const expected = new Map([...student.expected, ...student.pending]);
      let earned = 0;
      let maximum = 0;
      for (const question of detail.questions || []) {
        const selected = expected.get(question.question_id)?.selected_option_id ?? null;
        if (question.selected_option_id !== selected) integrity.push({ index, error: 'graded-selection-mismatch', question_id: question.question_id });
        maximum += Number(question.max_score);
        if (question.options.some((option) => option.id === selected && option.is_correct)) earned += Number(question.max_score);
      }
      const expectedScore = maximum > 0 ? Math.round(earned / maximum * Number(detail.total_score_scale) * 100) / 100 : 0;
      if (Math.abs(expectedScore - Number(detail.total_score)) > 0.001 || (detail.questions || []).length !== 50) integrity.push({ index, error: 'grade-mismatch' });
    }
  } catch { integrity.push({ index, error: 'submission-or-reconciliation-failed' }); }
}

const monitors = teacherSessions.map(monitor);
const admin = (async () => {
  while (!stop && adminToken) {
    try { await request('admin', '/admin/dashboard/stats', adminToken); } catch { /* Recorded. */ }
    await sleep(15000);
  }
})();
await Promise.allSettled(students.map(studentRun));
await sleep(3500);
stop = true;
await Promise.allSettled([...monitors, admin]);
const percentile = (values, fraction) => values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1] : null;
const metrics = Object.fromEntries([...samples].map(([group, values]) => [group, {
  requests: values.length, failures: values.filter((item) => item.status !== 200 && item.status !== 201 && item.status !== 202).length,
  p50_ms: percentile(values.map((item) => item.ms), 0.5), p95_ms: percentile(values.map((item) => item.ms), 0.95), max_ms: Math.max(...values.map((item) => item.ms)),
}]));
const report = {
  generated_at: new Date().toISOString(), students: count, teachers: 2, admins: 1, seconds,
  students_started: students.length, teachers_started: teacherSessions.length, admin_started: Boolean(adminToken),
  metrics, monitor_api_visibility_p95_ms: percentile(monitorLag, 0.95), monitor_observations: monitorLag.length,
  unobserved_changes: [...pendingObservations.values()].reduce((total, items) => total + items.length, 0),
  integrity_errors: integrity, request_errors: errors,
  preliminary_pass: students.length === count && teacherSessions.length === 2 && Boolean(adminToken) && errors.length === 0 && integrity.length === 0 && [...pendingObservations.values()].every((items) => items.length === 0) && (metrics.save?.p95_ms ?? Infinity) < 1000 && (metrics.submit?.p95_ms ?? Infinity) < 3000 && (percentile(monitorLag, 0.95) ?? Infinity) < 5000,
  limits: 'API-only rehearsal. Browser paint, offline reload, close/submit races, CPU/RAM/EP/IOPS/disk and backup restore require the accompanying manual runbook. Does not certify hosting capacity.',
};
await writeFile(arg('--output', 'exam-rehearsal-report.local.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ students: count, preliminary_pass: report.preliminary_pass, request_errors: errors.length, integrity_errors: integrity.length, save_p95_ms: metrics.save?.p95_ms, submit_p95_ms: metrics.submit?.p95_ms, monitor_api_p95_ms: report.monitor_api_visibility_p95_ms }, null, 2));
if (!report.preliminary_pass) process.exitCode = 1;
