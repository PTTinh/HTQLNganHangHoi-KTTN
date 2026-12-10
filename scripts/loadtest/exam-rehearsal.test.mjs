import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('load driver reconciles acknowledgements, repeated receipts and grades against a local mock API', { timeout: 70000 }, async () => {
  const attempts = new Map();
  const studentIds = { 's1@example.test': 1, 's2@example.test': 2 };
  const server = createServer(async (request, response) => {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    const path = new URL(request.url, 'http://localhost').pathname.replace('/api', '');
    const token = request.headers.authorization?.replace('Bearer ', '');
    let data = {};
    const paper = (id) => ({ attempt_id: id, total_questions: 50, questions: Array.from({ length: 50 }, (_, i) => ({ question_id: i + 1, question_order: i + 1, selected_option_id: null, is_flagged: false, sync_version: 0, options: [1, 2, 3, 4].map((j) => ({ id: i * 4 + j, content: String(j) })) })) });
    if (path === '/auth/login') data = { access_token: body.email };
    else if (/\/student\/exams\/\d+\/start/.test(path)) {
      const id = studentIds[token];
      if (!attempts.has(id)) attempts.set(id, { revision: 0, answers: new Map(), receipt: null });
      data = paper(id);
    } else if (/\/student\/attempts\/\d+/.test(path)) {
      const id = Number(path.split('/')[3]);
      const attempt = attempts.get(id);
      if (path.endsWith('sync-answers')) {
        const versions = {};
        for (const answer of body.answers) {
          const previous = attempt.answers.get(answer.question_id);
          const version = (previous?.sync_version || 0) + 1;
          attempt.answers.set(answer.question_id, { ...answer, sync_version: version });
          versions[answer.question_id] = version;
        }
        attempt.revision++;
        data = { versions, conflicts: [], answers_revision: attempt.revision, saved_at: new Date().toISOString() };
      } else if (path.endsWith('heartbeat')) data = { status: 'in_progress', answers_revision: attempt.revision, answers: [...attempt.answers.values()] };
      else if (path.endsWith('submit')) {
        if (!attempt.receipt) {
          attempt.receipt = { attempt_id: id, submitted_at: new Date().toISOString(), status: 'submitted' };
          data = { result: attempt.receipt };
        } else data = attempt.receipt;
      }
    } else if (path.endsWith('/monitor')) {
      const examId = Number(path.split('/')[3]);
      data = { attempts: [...attempts].filter(([id, attempt]) => id === examId && !attempt.receipt).map(([id, attempt]) => ({ attempt_id: id, answers_revision: attempt.revision })) };
    } else if (/\/teacher\/exams\/\d+\/attempts\/\d+$/.test(path)) {
      const id = Number(path.split('/')[5]);
      const attempt = attempts.get(id);
      const questions = paper(id).questions.map((question) => ({ ...question, max_score: 0.2, selected_option_id: attempt.answers.get(question.question_id)?.selected_option_id ?? null, options: question.options.map((option, i) => ({ ...option, is_correct: i === 0 })) }));
      const score = questions.reduce((sum, question) => sum + (question.options[0].id === question.selected_option_id ? 0.2 : 0), 0);
      data = { questions, total_score_scale: 10, total_score: Math.round(score * 100) / 100 };
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(data));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const directory = await mkdtemp(join(tmpdir(), 'exam-driver-test-'));
  const configPath = join(directory, 'manifest.json');
  const reportPath = join(directory, 'report.json');
  try {
    const account = (email, extra = {}) => ({ email, password: 'synthetic-only', ...extra });
    await writeFile(configPath, JSON.stringify({ base_url: `http://127.0.0.1:${server.address().port}/api`, students: [account('s1@example.test', { exam_id: 1 }), account('s2@example.test', { exam_id: 2 })], teachers: [account('t1@example.test', { exam_ids: [1] }), account('t2@example.test', { exam_ids: [2] })], admin: account('a@example.test') }));
    const child = spawn(process.execPath, [fileURLToPath(new URL('./exam-rehearsal.mjs', import.meta.url)), '--config', configPath, '--students', '2', '--seconds', '30', '--output', reportPath, '--confirm-staging'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let diagnostic = '';
    child.stdout.on('data', (chunk) => { diagnostic += chunk; });
    child.stderr.on('data', (chunk) => { diagnostic += chunk; });
    const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', resolve); });
    const report = JSON.parse(await readFile(reportPath, 'utf8'));
    assert.equal(code, 0, diagnostic + JSON.stringify(report.integrity_errors));
    assert.equal(report.preliminary_pass, true);
    assert.equal(report.metrics['grade-reconcile'].requests, 2);
    assert.equal(report.unobserved_changes, 0);
    assert.deepEqual(report.integrity_errors, []);
    assert.ok(report.metrics.save.requests > 5);
    assert.equal(JSON.stringify(report).includes('synthetic-only'), false);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    // Delete only the two explicitly created files, then the now-empty test directory.
    for (const file of [configPath, reportPath]) await unlink(file).catch(() => {});
    await rmdir(directory);
  }
});
