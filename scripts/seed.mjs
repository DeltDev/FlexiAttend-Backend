/**
 * FlexiAttend database seeder.
 *
 * Fills users, employees, attendances and attendance_photos with demo data so
 * the screens have something real to render before the CRUD stories land.
 * Positions are left alone: migration 004 seeds that reference data.
 *
 * Idempotent: every run clears the demo tables first (children first) and
 * rewrites them. It never touches positions.
 *
 * Run: pnpm seed
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import oracledb from 'oracledb';
import bcrypt from 'bcryptjs';

// 1x1 white JPEG: the demo photo files must exist, or the photo route 404s.
const PIXEL_JPEG =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwcJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPDs0NDT/wAALCAABAAEBAREA/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmwA/9k=';

const PASSWORD = 'Rahasia#2026';
const TIMEZONE_OFFSET = '+07:00'; // Asia/Jakarta
const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './uploads';

const HRD = {
  id: '8f14e45f-ceea-467a-9c05-4f0f0f1a2b3c',
  email: 'hrd@dexa.co.id',
  role: 'HRD_ADMIN',
};

const EMPLOYEES = [
  {
    userId: '0d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    employeeId: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01',
    fullName: 'Budi Santoso',
    email: 'budi@dexa.co.id',
    positionCode: 'IT-DEV',
    phone: '081234567890',
    joinedAt: '2024-03-01',
    // late check-ins: work date -> minutes past 09:00
    late: { '2026-12-08': 72 },
    // work dates without a row, so the "not checked in" count is not zero
    absent: [],
    noCheckOut: ['2026-12-08'],
  },
  {
    userId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
    employeeId: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d02',
    fullName: 'Siti Aminah',
    email: 'siti.aminah@dexa.co.id',
    positionCode: 'IT-QA',
    phone: '081298765432',
    joinedAt: '2025-01-15',
    late: {},
    absent: ['2026-12-03'],
    noCheckOut: [],
  },
  {
    userId: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
    employeeId: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d03',
    fullName: 'Andi Wijaya',
    email: 'andi.wijaya@dexa.co.id',
    positionCode: 'HRD-STF',
    phone: '081377788899',
    joinedAt: '2023-08-21',
    late: { '2026-12-04': 25 },
    absent: [],
    noCheckOut: [],
  },
  {
    userId: '3c4d5e6f-7a8b-4c9d-0e1f-2a3b4c5d6e7f',
    employeeId: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d04',
    fullName: 'Dewi Lestari',
    email: 'dewi.lestari@dexa.co.id',
    positionCode: 'FIN-ACC',
    phone: '081455566677',
    joinedAt: '2022-11-07',
    late: {},
    absent: [],
    noCheckOut: [],
  },
  {
    userId: '4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f70',
    employeeId: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d05',
    fullName: 'Rizky Pratama',
    email: 'rizky.pratama@dexa.co.id',
    positionCode: 'IT-DEV',
    phone: '081522233344',
    joinedAt: '2026-02-02',
    late: {},
    absent: ['2026-12-09'],
    noCheckOut: [],
  },
];

/** Last 14 calendar days, newest last, weekends dropped. */
function workDates(today = new Date('2026-12-10T00:00:00Z')) {
  const dates = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - offset);
    const weekday = day.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    dates.push(day.toISOString().slice(0, 10));
  }
  return dates;
}

/** Jakarta wall-clock time on a work date -> Date in UTC. */
function jakarta(date, clock) {
  return new Date(`${date}T${clock}:00${TIMEZONE_OFFSET}`);
}

function minutesBetween(from, to) {
  return Math.round((to.getTime() - from.getTime()) / 60000);
}

/**
 * 'YYYY-MM-DD HH24:MI:SS' in UTC. Binding a Date object would write the
 * machine's local wall clock, and the columns hold UTC instants (NFR-C2).
 */
function utcStamp(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function main() {
  const connection = await oracledb.getConnection({
    user: process.env.DB_USER ?? 'dexa',
    password: process.env.DB_PASSWORD ?? 'DexaPass2026',
    connectString: `${process.env.DB_HOST ?? 'localhost'}:${process.env.DB_PORT ?? '1521'}/${process.env.DB_SERVICE_NAME ?? 'FREEPDB1'}`,
  });

  try {
    const positions = await connection.execute(
      `SELECT id, code FROM positions`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    const positionId = new Map(positions.rows.map((row) => [row.CODE, row.ID]));
    if (positionId.size === 0) {
      throw new Error('positions is empty: run `pnpm migration:run` first.');
    }

    // Clean slate, children first. Committed below with the inserts.
    for (const table of ['attendance_photos', 'attendances', 'employees', 'users']) {
      await connection.execute(`DELETE FROM ${table}`);
    }

    const hash = await bcrypt.hash(PASSWORD, 10);

    const insertUser = `INSERT INTO users (id, email, passwordHash, role, isActive)
      VALUES (:id, :email, :hash, :role, 1)`;
    await connection.execute(insertUser, [HRD.id, HRD.email, hash, HRD.role]);

    for (const person of EMPLOYEES) {
      await connection.execute(insertUser, [
        person.userId,
        person.email,
        hash,
        'EMPLOYEE',
      ]);
    }

    const insertEmployee = `INSERT INTO employees
      (id, userId, fullName, positionId, joinedAt, phone, employmentStatus)
      VALUES (:id, :userId, :fullName, :positionId,
              TO_DATE(:joinedAt, 'YYYY-MM-DD'), :phone, 'ACTIVE')`;
    for (const person of EMPLOYEES) {
      const pid = positionId.get(person.positionCode);
      if (!pid) throw new Error(`unknown position code ${person.positionCode}`);
      await connection.execute(insertEmployee, [
        person.employeeId,
        person.userId,
        person.fullName,
        pid,
        person.joinedAt,
        person.phone,
      ]);
    }

    const insertAttendance = `INSERT INTO attendances
      (id, employeeId, workDate, checkInAt, checkOutAt, durationMinutes, status, note)
      VALUES (:id, :employeeId, TO_DATE(:workDate, 'YYYY-MM-DD'),
              TO_TIMESTAMP(:checkInAt, 'YYYY-MM-DD HH24:MI:SS'),
              TO_TIMESTAMP(:checkOutAt, 'YYYY-MM-DD HH24:MI:SS'),
              :durationMinutes, :status, :note)`;
    const insertPhoto = `INSERT INTO attendance_photos
      (id, attendanceId, kind, storageKey, mimeType, sizeBytes)
      VALUES (:id, :attendanceId, 'CHECK_IN', :storageKey, 'image/jpeg', :sizeBytes)`;

    const dates = workDates();
    const jpeg = Buffer.from(PIXEL_JPEG, 'base64');
    let attendanceCount = 0;
    let photoCount = 0;

    for (const person of EMPLOYEES) {
      for (const date of dates) {
        if (person.absent.includes(date)) continue;

        const lateMinutes = person.late[date] ?? 0;
        const clock = (minutes) =>
          `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
        const checkIn = jakarta(date, lateMinutes ? clock(9 * 60 + lateMinutes) : '08:30');
        const closed = !person.noCheckOut.includes(date);
        const checkOut = closed ? jakarta(date, '17:02') : null;
        const status = lateMinutes ? 'LATE' : 'PRESENT';

        const attendanceId = randomUUID();
        await connection.execute(insertAttendance, [
          attendanceId,
          person.employeeId,
          date,
          utcStamp(checkIn),
          checkOut ? utcStamp(checkOut) : null,
          checkOut ? minutesBetween(checkIn, checkOut) : null,
          status,
          lateMinutes ? 'WFH, macet di jalan' : 'WFH dari rumah',
        ]);
        attendanceCount += 1;

        // Forward slashes in the key: it is also JSON, and it must resolve the
        // same way on Windows and inside the Linux container.
        const storageKey = `seed/${person.employeeId}/${date}-check-in.jpg`;
        const file = join(UPLOAD_DIR, 'seed', person.employeeId, `${date}-check-in.jpg`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, jpeg);

        await connection.execute(insertPhoto, [
          randomUUID(),
          attendanceId,
          storageKey,
          jpeg.length,
        ]);
        photoCount += 1;
      }
    }

    await connection.commit();

    console.log('Seed complete.');
    console.log(`  users          : 1 HRD admin + ${EMPLOYEES.length} employees`);
    console.log(`  employees      : ${EMPLOYEES.length}`);
    console.log(`  attendances    : ${attendanceCount} (weekdays ${dates[0]} .. ${dates.at(-1)})`);
    console.log(`  photos         : ${photoCount} files under ${join(UPLOAD_DIR, 'seed')}`);
    console.log(`  password       : ${PASSWORD} (all accounts)`);
    console.log(`  HRD login      : ${HRD.email}`);
    console.log(`  employee login : ${EMPLOYEES[0].email}`);
    console.log('  demo cases     : 2 LATE days, 1 open record, 2 missing days');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.close();
  }
}

await main();
