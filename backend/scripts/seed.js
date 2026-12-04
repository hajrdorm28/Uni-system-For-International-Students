/*
 * Loads the supplied database dump (data/seed/*.json) into MongoDB.
 *   npm run seed            -> only if the database is empty
 *   npm run seed -- --reset -> wipe the collections first
 * Plain-text passwords in the dump are hashed (bcrypt); they are never stored as-is.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const config = require('../src/config/env');
const M = require('../src/models');

const read = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/seed', `${n}.json`), 'utf8'));
const hash = (p) => bcrypt.hash(p, config.bcryptRounds);

async function main() {
  await mongoose.connect(config.mongoUri);
  const reset = process.argv.includes('--reset');
  if (reset) await Promise.all(Object.values(M).map((m) => m.deleteMany({})));
  else if (await M.User.countDocuments()) {
    console.log('Database is not empty. Use "npm run seed -- --reset" to reload.');
    return mongoose.disconnect();
  }

  // users.json contains one record that is really a fee (no username/role); it is skipped.
  const usersRaw = read('users');
  const users = usersRaw.filter((u) => u.username && u.role);
  const skipped = usersRaw.length - users.length;
  const students = read('students');

  // A student without a sign-in account (student2 in the dump) gets one built from the student record.
  const have = new Set(users.map((u) => u.username.toLowerCase()));
  const missing = students.filter((s) => !have.has(s.username.toLowerCase()))
    .map((s) => ({ username: s.username, password: s.password, fullName: s.fullName, email: s.email, role: 'STUDENT' }));

  const userDocs = [];
  for (const u of [...users, ...missing]) {
    userDocs.push({
      ...(u._id ? { _id: u._id } : {}), username: u.username, fullName: u.fullName, email: u.email, role: u.role,
      passwordHash: u.password ? await hash(u.password) : null,
      ...(u.role === 'STAFF' ? { staffNo: 'SA-001', department: 'Student Affairs - International Students' } : {}),
    });
  }
  await M.User.insertMany(userDocs);
  // Credentials live only in `users`; they are removed from the student documents.
  await M.Student.insertMany(students.map(({ password, ...s }) => s));
  await M.Fee.insertMany(read('fees'));
  await M.Notification.insertMany(read('notifications'));
  const meetings = read('meetings'); if (meetings.length) await M.Meeting.insertMany(meetings);
  await M.PrintTemplate.insertMany(read('print_templates'));
  const logs = read('print_logs'); if (logs.length) await M.PrintLog.insertMany(logs);

  console.log(`Seeded: ${userDocs.length} users (${skipped} invalid record skipped, ${missing.length} created), ${students.length} students.`);
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
