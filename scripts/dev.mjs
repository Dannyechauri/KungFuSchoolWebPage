import { createServer as createNetServer } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { networkInterfaces, userInfo } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

import bcrypt from 'bcryptjs';
import pg from 'pg';
import { createServer as createViteServer } from 'vite';

const { Client } = pg;
const DATABASE_NAME = 'kungfu_school_dev';
const DATABASE_COMMENT = 'instituto-wushu:development:v1';
const SEED_VERSION = 'school-data-v7-curriculo-realista';
const FRONT_DIRECTORY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND_DIRECTORY = path.resolve(FRONT_DIRECTORY, '../KungFuBackendService/backend-service');
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
// Con --lan, la web y el backend aceptan conexiones de otros dispositivos de la red
// (p. ej. el móvil por la wifi). Sin él, solo desde este ordenador.
const LAN = process.argv.includes('--lan');
const LISTEN_HOST = LAN ? '0.0.0.0' : '127.0.0.1';

function lanAddresses() {
  return Object.values(networkInterfaces()).flat()
    .filter((address) => address && address.family === 'IPv4' && !address.internal)
    .map((address) => address.address);
}

let backendProcess;
let viteServer;
let closing = false;

function readDevelopmentEnvironment() {
  const environmentPath = path.join(FRONT_DIRECTORY, '.env.dev.local');
  if (!existsSync(environmentPath)) return {};

  const parsed = {};
  for (const rawLine of readFileSync(environmentPath, 'utf8').split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator < 1) throw new Error(`La línea "${rawLine}" de .env.dev.local no tiene formato NOMBRE=valor.`);
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    parsed[key] = value;
  }
  return parsed;
}

function getConfiguration() {
  const localEnvironment = readDevelopmentEnvironment();
  const value = (key, fallback = '') => process.env[key] ?? localEnvironment[key] ?? fallback;
  const host = value('DEV_DB_HOST', '127.0.0.1').toLowerCase();
  const port = Number(value('DEV_DB_PORT', '5432'));
  if (!LOCAL_HOSTS.has(host)) throw new Error('DEV_DB_HOST debe ser localhost, 127.0.0.1 o ::1. El lanzador no crea bases de datos remotas.');
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error('DEV_DB_PORT debe ser un puerto válido.');
  return {
    host,
    port,
    user: value('DEV_DB_USER', process.platform === 'win32' ? 'postgres' : userInfo().username),
    password: value('DEV_DB_PASSWORD'),
  };
}

function databaseOptions(configuration, database) {
  return { host: configuration.host, port: configuration.port, user: configuration.user, password: configuration.password || undefined, database, connectionTimeoutMillis: 8_000 };
}

async function withClient(configuration, database, callback) {
  const client = new Client(databaseOptions(configuration, database));
  await client.connect();
  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}

async function prepareDevelopmentDatabase(configuration) {
  await withClient(configuration, 'postgres', async (client) => {
    const result = await client.query('SELECT description FROM pg_database LEFT JOIN pg_shdescription ON objoid = pg_database.oid WHERE datname = $1', [DATABASE_NAME]);
    if (result.rowCount === 0) {
      await client.query(`CREATE DATABASE ${DATABASE_NAME}`);
      await client.query(`COMMENT ON DATABASE ${DATABASE_NAME} IS '${DATABASE_COMMENT}'`);
      console.log(`Base de datos de desarrollo creada: ${DATABASE_NAME}`);
      return;
    }
    if (result.rows[0].description !== DATABASE_COMMENT) throw new Error(`La base ${DATABASE_NAME} ya existe pero no pertenece a este entorno de desarrollo. No se ha modificado.`);
    console.log(`Base de datos de desarrollo encontrada: ${DATABASE_NAME}`);
  });
}


async function resetDevelopmentDatabase(configuration) {
  await withClient(configuration, 'postgres', async (client) => {
    const result = await client.query('SELECT description FROM pg_database LEFT JOIN pg_shdescription ON objoid = pg_database.oid WHERE datname = $1', [DATABASE_NAME]);
    if (result.rowCount === 0) {
      console.log('No existe una base de desarrollo previa: ' + DATABASE_NAME);
      return;
    }
    if (result.rows[0].description !== DATABASE_COMMENT) throw new Error('La base ' + DATABASE_NAME + ' no pertenece a este entorno de desarrollo. No se ha eliminado.');
    await client.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()', [DATABASE_NAME]);
    await client.query('DROP DATABASE ' + DATABASE_NAME);
    console.log('Base de datos de desarrollo eliminada: ' + DATABASE_NAME);
  });
}

async function assertPortFree(port) {
  await new Promise((resolve, reject) => {
    const server = createNetServer();
    server.once('error', () => reject(new Error(`El puerto ${port} ya está ocupado. Cierra el proceso que lo usa antes de ejecutar npm run dev.`)));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

function startBackend(configuration) {
  if (!existsSync(BACKEND_DIRECTORY)) throw new Error(`No se ha encontrado el backend en ${BACKEND_DIRECTORY}. Comprueba que el submódulo esté inicializado.`);
  const databaseUrl = new URL('postgresql://localhost');
  databaseUrl.hostname = configuration.host;
  databaseUrl.port = String(configuration.port);
  databaseUrl.username = configuration.user;
  if (configuration.password) databaseUrl.password = configuration.password;
  databaseUrl.pathname = '/' + DATABASE_NAME;
  const environment = {
    ...process.env,
    NODE_ENV: 'development',
    HOST: LISTEN_HOST,
    PORT: '8080',
    DATABASE_URL: databaseUrl.toString(),
    DB_HOST: configuration.host,
    DB_PORT: String(configuration.port),
    DB_NAME: DATABASE_NAME,
    DB_USER: configuration.user,
    DB_PASSWORD: configuration.password,
    COOKIE_SECURE: 'false',
    CORS_ORIGINS: 'http://127.0.0.1:8000,http://localhost:8000',
  };
  const command = process.platform === 'win32' ? process.env.ComSpec ?? 'cmd.exe' : 'sh';
  const argumentsForCommand = process.platform === 'win32'
    ? ['/d', '/s', '/c', 'npm.cmd run dev']
    : ['-c', 'npm run dev'];
  const child = spawn(command, argumentsForCommand, { cwd: BACKEND_DIRECTORY, env: environment, stdio: 'inherit', detached: process.platform !== 'win32' });
  child.once('error', (error) => console.error(`No se ha podido arrancar el backend: ${error.message}`));
  return child;
}

async function waitForBackend(child) {
  const deadline = Date.now() + 300_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`El backend terminó durante el arranque (código ${child.exitCode}).`);
    try {
      const response = await fetch('http://127.0.0.1:8080/api/database/health');
      if (response.ok) {
        console.log('Backend disponible en http://127.0.0.1:8080');
        return;
      }
    } catch {
      // El backend Node todavía está arrancando.
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error('El backend no ha estado disponible en cinco minutos. Revisa el registro anterior.');
}

function dateTimeAt(dayOffset, hour, minute = 0) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
}

function dateTimeOnWeekday(weekOffset, weekday, hour, minute = 0) {
  const today = new Date();
  const currentWeekday = (today.getDay() + 6) % 7;
  return dateTimeAt((weekOffset * 7) + weekday - currentWeekday, hour, minute);
}

function addMinutesToLocal(dateTime, minutes) {
  const date = new Date(`${dateTime}Z`);
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}T${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}:${String(date.getUTCSeconds()).padStart(2, '0')}`;
}


function birthdayFor(index) {
  const year = 1968 + ((index * 3) % 45);
  const month = ((index * 7) % 12) + 1;
  const day = ((index * 11) % 27) + 1;
  return String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

function joinedAtFor(index) {
  const year = 2020 + (index % 7);
  const month = ((index * 5) % 12) + 1;
  const day = ((index * 3) % 25) + 1;
  return String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

async function seedDatabase(configuration) {
  await withClient(configuration, DATABASE_NAME, async (client) => {
    await client.query('BEGIN');
    try {
      await client.query('CREATE SCHEMA IF NOT EXISTS dev_support');
      await client.query('CREATE TABLE IF NOT EXISTS dev_support.seed_state (version text PRIMARY KEY, seeded_at timestamptz NOT NULL DEFAULT now())');
      const seeded = await client.query('SELECT version FROM dev_support.seed_state ORDER BY seeded_at DESC LIMIT 1');
      if (seeded.rowCount > 0) {
        await client.query('COMMIT');
        console.log(`Datos de demostración ya presentes (${seeded.rows[0].version}); se conservan los cambios locales.`);
        return;
      }
      await client.query("UPDATE estilos SET nombre = 'Shaolin del Norte' WHERE nombre = 'Shaolin'");
      await client.query("UPDATE estilos SET nombre = 'Wing Chun' WHERE nombre = 'Ving Tsun'");
      await client.query("DELETE FROM estilos WHERE nombre = 'Jungar' AND NOT EXISTS (SELECT 1 FROM formas WHERE formas.id_estilo = estilos.id_estilo)");

      const styles = [
        ['Shaolin del Norte', 'Shaolin del Norte (Bei Shaolin): formas largas, piernas amplias y trabajo acrobático.'],
        ['Hung Gar', 'Hung Gar o Hung Kuen: estilo sureño de posiciones firmes y trabajo de tigre y grulla.'],
        ['Taijiquan estilo Yang', 'Taijiquan de la familia Yang, de movimientos amplios y continuos.'],
        ['Wing Chun', 'Sistema de corta distancia centrado en estructura y línea central.'],
        ['Xingyiquan', 'Xingyiquan, también escrito Xing Yi Quan: cinco elementos y doce animales.'],
        ['Tanglangquan', 'Tanglangquan o Mantis religiosa: manos rápidas y cambios de ritmo.'],
        ['Baguazhang', 'Baguazhang: palmas y desplazamiento circular.'],
        ['Bajiquan', 'Bajiquan: potencia explosiva a muy poca distancia.'],
      ];
      const styleIds = new Map();
      for (const [name, description] of styles) {
        const result = await client.query('INSERT INTO estilos (nombre, descripcion) VALUES ($1, $2) ON CONFLICT (nombre) DO UPDATE SET descripcion = EXCLUDED.descripcion RETURNING id_estilo', [name, description]);
        styleIds.set(name, result.rows[0].id_estilo);
      }
      const curricula = [
        ['Shaolin del Norte', ['Tan Tui', 'Lian Bu Quan', 'Gong Li Quan', 'Xiao Hong Quan', 'Da Hong Quan', 'Pao Quan', 'Cha Quan', 'Luohan Quan', 'Mei Hua Quan', 'Qi Xing Quan', 'Tong Bei Quan'], ['Bastón (Gun)', 'Sable (Dao)', 'Espada recta (Jian)', 'Lanza (Qiang)', 'Alabarda (Pu Dao)', 'Sable doble (Shuang Dao)', 'Espada doble (Shuang Jian)', 'Bastón de tres secciones', 'Látigo de nueve secciones']],
        ['Hung Gar', ['Mui Fa Kuen', 'Lau Gar Kuen', 'Gung Ji Fuk Fu Kuen', 'Fu Hok Seung Ying Kuen', 'Tit Sin Kuen'], ['Bastón largo', 'Sable mariposa', 'Lanza', 'Sable doble', 'Gancho de tigre']],
        ['Taijiquan estilo Yang', ['Forma tradicional Yang (108 movimientos)', 'Forma Yang de 49 movimientos', 'Forma Yang de 16 movimientos', 'Forma Yang de 13 movimientos', 'Forma Yang de demostración'], ['Espada (Jian)', 'Sable (Dao)', 'Abanico', 'Lanza', 'Bastón']],
        ['Wing Chun', ['Siu Nim Tao', 'Chum Kiu', 'Biu Jee'], ['Bastón largo (Luk Dim Boon Gwan)', 'Cuchillos mariposa (Baat Jaam Do)']],
        ['Xingyiquan', ['Wu Xing Quan', 'Lian Huan Quan', 'Za Shi Chui', 'Shi Er Xing', 'Ba Shi Quan'], ['Lanza', 'Sable', 'Espada', 'Bastón largo', 'Alabarda']],
        ['Tanglangquan', ['Beng Bu Quan', 'Luan Jie Quan', 'Ba Zhou', 'Zhai Yao', 'Mei Hua Lu'], ['Bastón', 'Sable', 'Espada', 'Lanza', 'Látigo de nueve secciones']],
        ['Baguazhang', ['Lao Ba Zhang', 'Ding Shi Ba Zhang', 'You Shen Ba Gua Zhang', 'Liu Shi Si Zhang', 'Tian Gan Quan'], ['Espada', 'Sable', 'Lanza', 'Bastón', 'Cuchillos de cuerno de ciervo']],
        ['Bajiquan', ['Xiao Baji', 'Da Baji'], ['Lanza', 'Bastón', 'Espada']],
      ];
      const formIds = new Map();
      for (const [styleName, emptyHandForms, weaponForms] of curricula) {
        for (const name of emptyHandForms) {
          const result = await client.query('INSERT INTO formas (id_estilo, nombre, descripcion) VALUES ($1, $2, $3) ON CONFLICT (nombre) DO UPDATE SET id_estilo = EXCLUDED.id_estilo, descripcion = EXCLUDED.descripcion RETURNING id_forma', [styleIds.get(styleName), name, 'Mano vacía · forma del currículo de ' + styleName + '.']);
          formIds.set(name, result.rows[0].id_forma);
        }
        for (const weapon of weaponForms) {
          const name = weapon + ' · ' + styleName;
          const result = await client.query('INSERT INTO formas (id_estilo, nombre, descripcion) VALUES ($1, $2, $3) ON CONFLICT (nombre) DO UPDATE SET id_estilo = EXCLUDED.id_estilo, descripcion = EXCLUDED.descripcion RETURNING id_forma', [styleIds.get(styleName), name, 'Arma · ' + weapon + '.']);
          formIds.set(name, result.rows[0].id_forma);
        }
      }
      // Currículo de Shaolin del Norte: en cada cinturón, dos obligatorias (una de mano vacía y otra de
      // arma) y unas optativas que cada alumno elige (2 en los primeros cinturones, 1 en los altos).
      // Las formas de un cinturón son las que hay que saber para pasar al siguiente.
      const shaolin = (weapon) => weapon + ' · Shaolin del Norte';
      const grades = [
        ['Cinturón Blanco', 1, 'Blanco', ['Tan Tui', shaolin('Bastón (Gun)')], [], 2],
        ['Cinturón Amarillo', 2, 'Amarillo', ['Lian Bu Quan', shaolin('Sable (Dao)')], [], 2],
        ['Cinturón Naranja', 3, 'Naranja', ['Gong Li Quan', shaolin('Espada recta (Jian)')], [], 2],
        ['Cinturón Verde', 4, 'Verde', ['Xiao Hong Quan', shaolin('Lanza (Qiang)')], ['Abanico · Taijiquan estilo Yang'], 2],
        ['Cinturón Azul', 5, 'Azul', ['Da Hong Quan', shaolin('Alabarda (Pu Dao)')], [], 1],
        ['Cinturón Marrón', 6, 'Marrón', ['Pao Quan', shaolin('Sable doble (Shuang Dao)')], [], 1],
        ['Cinturón Negro I Dan', 7, 'Negro', ['Cha Quan', shaolin('Espada doble (Shuang Jian)')], ['Tong Bei Quan'], 1],
      ];
      // Formas que valen como optativa: de Shaolin del Norte que no son obligatorias, y de otros estilos.
      const electivePool = [
        'Luohan Quan', 'Mei Hua Quan', 'Qi Xing Quan', shaolin('Bastón de tres secciones'), shaolin('Látigo de nueve secciones'),
        'Mui Fa Kuen', 'Siu Nim Tao', 'Forma Yang de 16 movimientos', 'Beng Bu Quan', 'Wu Xing Quan', 'Xiao Baji', 'Lao Ba Zhang',
        'Lau Gar Kuen', 'Chum Kiu', 'Lian Huan Quan', 'Luan Jie Quan', 'Ding Shi Ba Zhang', 'Da Baji', 'Sable mariposa · Hung Gar',
      ];
      // Estilo de todos los grados y alumnos de demostración.
      const defaultStyleId = styleIds.get('Shaolin del Norte');
      const gradeIds = new Map();
      for (const [name, order, beltColor, requiredFormNames, optionalFormNames, electiveCount] of grades) {
        const result = await client.query('INSERT INTO grados (nombre, orden_grado, color_cinturon, formas_requeridas, id_estilo, formas_optativas) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id_estilo, orden_grado) DO UPDATE SET nombre = EXCLUDED.nombre, color_cinturon = EXCLUDED.color_cinturon, formas_requeridas = EXCLUDED.formas_requeridas, id_estilo = EXCLUDED.id_estilo, formas_optativas = EXCLUDED.formas_optativas RETURNING id_grado', [name, order, beltColor, requiredFormNames.length + electiveCount, defaultStyleId, electiveCount]);
        const gradeId = result.rows[0].id_grado;
        gradeIds.set(name, gradeId);
        for (const formName of requiredFormNames) await client.query('INSERT INTO grado_forma (id_grado, id_forma, es_opcional) VALUES ($1, $2, FALSE) ON CONFLICT DO NOTHING', [gradeId, formIds.get(formName)]);
        for (const formName of optionalFormNames) await client.query('INSERT INTO grado_forma (id_grado, id_forma, es_opcional) VALUES ($1, $2, TRUE) ON CONFLICT DO NOTHING', [gradeId, formIds.get(formName)]);
      }

      // Contraseña de las cuentas de prueba: su nombre en minúsculas, sin acentos ni espacios.
      const namePassword = (name) => bcrypt.hash(name.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/gu, '').toLowerCase(), 10);
      // Fecha en que aprobó un cinturón: unos ocho meses por cinturón desde que entró, sin pasar de hoy.
      const passedOn = (joinedOn, order) => {
        const date = new Date(joinedOn + 'T12:00:00Z');
        date.setUTCDate(date.getUTCDate() + order * 240);
        const limit = new Date(Date.now() - 30 * 86_400_000);
        return (date < limit ? date : limit).toISOString().slice(0, 10);
      };
      // Optativas de un alumno: aprobadas en los cinturones ya superados (las que se indiquen) y, si toca,
      // en el actual. Las aprobadas de cinturones superados quedan como sabidas en la fecha de ese cinturón.
      async function giveElectives(studentId, joinedOn, currentOrder, { pastBelts, current = 0, pending = false, offset = 0 }) {
        let next = offset;
        const pick = () => formIds.get(electivePool[next++ % electivePool.length]);
        for (const [name, order, , , , count] of grades) {
          if (order >= currentOrder || !pastBelts.includes(order)) continue;
          for (let slot = 0; slot < count; slot += 1) {
            const formId = pick();
            await client.query("INSERT INTO alumno_forma_optativa (id_alumno, id_grado, id_forma, estado, fecha_revision) VALUES ($1, $2, $3, 'APROBADA', CURRENT_TIMESTAMP)", [studentId, gradeIds.get(name), formId]);
            await client.query('UPDATE alumno_forma SET fecha_aprendida = $3 WHERE id_alumno = $1 AND id_forma = $2', [studentId, formId, passedOn(joinedOn, order)]);
          }
        }
        if (pending) {
          const lowestIncomplete = grades.find(([, order]) => order < currentOrder && !pastBelts.includes(order));
          if (lowestIncomplete) await client.query("INSERT INTO alumno_forma_optativa (id_alumno, id_grado, id_forma, estado) VALUES ($1, $2, $3, 'PENDIENTE')", [studentId, gradeIds.get(lowestIncomplete[0]), pick()]);
        }
        const currentGrade = grades.find(([, order]) => order === currentOrder);
        const chosen = [];
        for (let slot = 0; slot < Math.min(current, currentGrade?.[5] ?? 0); slot += 1) {
          const formId = pick();
          chosen.push(formId);
          await client.query("INSERT INTO alumno_forma_optativa (id_alumno, id_grado, id_forma, estado, fecha_revision) VALUES ($1, $2, $3, 'APROBADA', CURRENT_TIMESTAMP)", [studentId, gradeIds.get(currentGrade[0]), formId]);
        }
        return chosen;
      }
      // Las obligatorias de los cinturones superados las marca la base de datos al dar de alta al alumno;
      // aquí se les pone la fecha en que aprobó cada cinturón.
      async function datePassedBelts(studentId, joinedOn, currentOrder) {
        for (const [, order, , requiredFormNames] of grades) {
          if (order >= currentOrder) continue;
          for (const formName of requiredFormNames) await client.query('UPDATE alumno_forma SET fecha_aprendida = $3 WHERE id_alumno = $1 AND id_forma = $2', [studentId, formIds.get(formName), passedOn(joinedOn, order)]);
        }
      }

      const passwordHash = await bcrypt.hash('WushuDemo2026!', 12);
      const existingAdmin = await client.query('SELECT 1 FROM administradores LIMIT 1');
      if (existingAdmin.rowCount === 0) {
        await client.query('INSERT INTO administradores (nombre, fecha_inicio, correo_electronico, password_hash) VALUES ($1, CURRENT_DATE, $2, $3)', ['Administración de demostración', 'admin@wushu.test', passwordHash]);
      } else {
        console.log('Cuenta ADMIN existente encontrada; se conservan sus credenciales.');
      }
      const instructors = [
        ['Marta Serra', '2018-09-01', ['Shaolin del Norte'], 'marta.serra@wushu.test'], ['Daniel Rius', '2019-01-10', ['Hung Gar'], 'daniel.rius@wushu.test'],
        ['Laia Font', '2019-09-15', ['Taijiquan estilo Yang'], 'laia.font@wushu.test'], ['Jordi Casals', '2020-02-01', ['Wing Chun'], 'jordi.casals@wushu.test'],
        ['Mei Lin', '2020-09-01', ['Xingyiquan'], 'mei.lin@wushu.test'], ['Chen Wei', '2021-01-12', ['Tanglangquan', 'Baguazhang'], 'chen.wei@wushu.test'],
        ['Sofia Rossi', '2021-09-01', ['Shaolin del Norte', 'Bajiquan'], 'sofia.rossi@wushu.test'], ['Arnau Vidal', '2022-01-10', ['Hung Gar', 'Xingyiquan'], 'arnau.vidal@wushu.test'],
        ['Lucía Martín', '2022-09-15', ['Taijiquan estilo Yang', 'Baguazhang'], 'lucia.martin@wushu.test'], ['Zhang Wei', '2023-02-15', ['Wing Chun', 'Tanglangquan'], 'zhang.wei@wushu.test'],
      ];
      const instructorIds = [];
      for (const [index, [name, hiredAt, specialties, email]] of instructors.entries()) {
        // Cada instructor es un alumno con es_instructor; el trigger crea su registro en instructores.
        const account = await client.query('INSERT INTO alumnos (fecha_ingreso, activo, id_grado, id_estilo_principal, correo_electronico, password_hash, nombre, es_instructor) VALUES ($1, TRUE, $2, $5, $3, $6, $4, TRUE) RETURNING id_alumno', [hiredAt, gradeIds.get(grades[grades.length - 1][0]), email, name, defaultStyleId, await namePassword(name)]);
        // Currículo completo: todas sus optativas de los cinturones superados, aceptadas.
        const blackOrder = grades[grades.length - 1][1];
        await datePassedBelts(account.rows[0].id_alumno, hiredAt, blackOrder);
        await giveElectives(account.rows[0].id_alumno, hiredAt, blackOrder, { pastBelts: grades.map(([, order]) => order), offset: index * 3 });
        const result = await client.query('UPDATE instructores SET fecha_contratacion = $2, id_estilo_especialidad = $3 WHERE id_alumno = $1 RETURNING id_instructor', [account.rows[0].id_alumno, hiredAt, styleIds.get(specialties[0])]);
        const instructorId = result.rows[0].id_instructor;
        instructorIds.push(instructorId);
        for (const styleName of specialties) await client.query('INSERT INTO instructor_estilo (id_instructor, id_estilo) VALUES ($1, $2)', [instructorId, styleIds.get(styleName)]);
      }

      const studentNames = [
        'Aina Puig', 'Marc Soler', 'Núria Vidal', 'Pau Ferrer', 'Laia Bosch', 'Jordi Pons', 'Carla Miró', 'Arnau Roca', 'Júlia Serra', 'Oriol Martí',
        'Berta Casas', 'Biel Navarro', 'Clara Prat', 'Gerard Vila', 'Mariona Costa', 'Pol Mas', 'Eva Sala', 'Ferran Puig', 'Sílvia Grau', 'Nil Comas',
        'Mireia Rius', 'Joan Esteve', 'Alba Fuster', 'Xavier Llorens', 'Irene Batlle', 'Sofía Rossi', 'Luca Bianchi', 'Elena Popescu', 'Andrei Ionescu', 'Marie Dubois',
        'Lucas Martin', 'Anna Kowalska', 'Tomasz Nowak', 'Hannah Müller', 'Jonas Weber', 'Inês Silva', 'Tiago Santos', 'Aoife Murphy', 'Klara Novak', 'Marek Horvat',
        'Li Wei', 'Wang Fang', 'Zhang Min', 'Chen Jie', 'Liu Yang', 'Zhao Lin', 'Xu Mei', 'Huang Tao', 'Zhou Yan', 'Wu Qiang',
      ];
      const studentIds = [];
      for (const [index, name] of studentNames.entries()) {
        const grade = grades[(index % (grades.length - 1)) + 1];
        const joinedOn = joinedAtFor(index);
        const result = await client.query('INSERT INTO alumnos (fecha_ingreso, activo, fecha_nacimiento, id_grado, id_estilo_principal, correo_electronico, password_hash, nombre) VALUES ($1, $2, $3, $4, $8, $5, $6, $7) RETURNING id_alumno', [joinedOn, index % 13 !== 0, birthdayFor(index), gradeIds.get(grade[0]), 'alumno.' + String(index + 1).padStart(2, '0') + '@wushu.test', await namePassword(name), name, defaultStyleId]);
        studentIds.push(result.rows[0].id_alumno);
        const studentId = result.rows[0].id_alumno;
        await datePassedBelts(studentId, joinedOn, grade[1]);
        // Currículo de cinturones anteriores: la mayoría completo; un tercio entró ya con cinturón y aún
        // no ha indicado sus optativas (algunos con una petición esperando al admin).
        const passedOrders = grades.filter(([, order]) => order < grade[1]).map(([, order]) => order);
        const newcomer = index % 3 === 2;
        // Su cinturón actual, en distintos momentos: sin empezar, a medias, listos para examen (todo al
        // 100 %) o con alguna ya sabida. El admin ya le ha puesto optativas a los que van más avanzados.
        const scenario = index % 5;
        const currentElectives = await giveElectives(studentId, joinedOn, grade[1], {
          pastBelts: newcomer ? passedOrders.slice(0, 1) : passedOrders,
          pending: newcomer && index % 2 === 1,
          current: scenario === 3 ? grade[5] : scenario === 1 ? 1 : 0,
          offset: index * 2,
        });
        for (const [formIndex, formId] of [...grade[3].map((formName) => formIds.get(formName)), ...currentElectives].entries()) {
          const percent = scenario === 1 ? [100, 50, 25][formIndex] : scenario === 2 ? [75][formIndex] : scenario === 3 ? 100 : scenario === 4 && formIndex > 0 ? 25 : undefined;
          if (scenario === 4 && formIndex === 0) await client.query('INSERT INTO alumno_forma (id_alumno, id_forma, fecha_aprendida) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [studentId, formId, joinedAtFor(Math.max(0, index - 1))]);
          else if (percent !== undefined) await client.query('INSERT INTO alumno_forma_progreso (id_alumno, id_forma, porcentaje) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [studentId, formId, percent]);
        }
      }

      // Cuentas para probar a mano (mismas contraseñas que el resto: el nombre en minúsculas).
      const testAccounts = [
        // Entró con Cinturón Verde: currículo a medias (Blanco completo, Amarillo con una aceptada y otra
        // pedida, Naranja sin indicar) y una optativa del Verde ya elegida, a medias.
        { name: 'Prueba Wushu', email: 'prueba.wushu@wushu.test', grade: 'Cinturón Verde', wushu: true, instructor: false },
        { name: 'Prueba Nowushu', email: 'prueba.nowushu@wushu.test', grade: null, wushu: false, instructor: false },
        { name: 'Prueba Instructor', email: 'prueba.instructor@wushu.test', grade: null, wushu: false, instructor: true },
      ];
      for (const account of testAccounts) {
        const created = await client.query('INSERT INTO alumnos (fecha_ingreso, activo, id_grado, id_estilo_principal, correo_electronico, password_hash, nombre, es_instructor, es_wushu) VALUES ($1, TRUE, $2, $3, $4, $5, $6, $7, $8) RETURNING id_alumno', ['2024-09-01', account.grade ? gradeIds.get(account.grade) : null, account.grade ? defaultStyleId : null, account.email, await namePassword(account.name), account.name, account.instructor, account.wushu]);
        if (account.name !== 'Prueba Wushu') continue;
        const studentId = created.rows[0].id_alumno;
        await datePassedBelts(studentId, '2024-09-01', 4);
        await giveElectives(studentId, '2024-09-01', 4, { pastBelts: [1], offset: 0 });
        const yellow = gradeIds.get('Cinturón Amarillo');
        await client.query("INSERT INTO alumno_forma_optativa (id_alumno, id_grado, id_forma, estado, fecha_revision) VALUES ($1, $2, $3, 'APROBADA', CURRENT_TIMESTAMP)", [studentId, yellow, formIds.get('Mui Fa Kuen')]);
        await client.query('UPDATE alumno_forma SET fecha_aprendida = $3 WHERE id_alumno = $1 AND id_forma = $2', [studentId, formIds.get('Mui Fa Kuen'), passedOn('2024-09-01', 2)]);
        await client.query("INSERT INTO alumno_forma_optativa (id_alumno, id_grado, id_forma, estado) VALUES ($1, $2, $3, 'PENDIENTE')", [studentId, yellow, formIds.get('Siu Nim Tao')]);
        await client.query("INSERT INTO alumno_forma_optativa (id_alumno, id_grado, id_forma, estado, fecha_revision) VALUES ($1, $2, $3, 'APROBADA', CURRENT_TIMESTAMP)", [studentId, gradeIds.get('Cinturón Verde'), formIds.get('Qi Xing Quan')]);
        await client.query('INSERT INTO alumno_forma_progreso (id_alumno, id_forma, porcentaje) VALUES ($1, $2, 50)', [studentId, formIds.get('Qi Xing Quan')]);
      }

      const courses = [
        ['Clase diaria · mañana', 'Clase diaria', 'Clase regular de mañana para práctica técnica general.', 'HABITUAL'],
        ['Clase diaria · tarde', 'Clase diaria', 'Clase regular de tarde para práctica técnica general.', 'HABITUAL'],
        ['Formas y técnica', 'Formas y técnica', 'Estudio de formas y técnica de los estilos impartidos por la escuela.', 'HABITUAL'],
        ['Preparación física para estilos', 'Preparación física', 'Movilidad, fuerza y acondicionamiento aplicados a la práctica de los estilos.', 'HABITUAL'],
        ['Combate Sanda', 'Sanda', 'Trabajo de distancia, combate y preparación específica de Sanda.', 'HABITUAL'],
        ['Taller de Shuai Jiao', 'Especialización', 'Curso especial de fin de semana sobre lucha tradicional china.', 'CURSO_ESPECIAL'],
        ['Introducción al Taijiquan estilo Chen', 'Especialización', 'Curso intensivo de fin de semana sobre un estilo invitado.', 'CURSO_ESPECIAL'],
        ['Defensa personal', 'Especialización', 'Curso especial de tarde sobre defensa personal.', 'CURSO_ESPECIAL'],
      ];
      const courseIds = [];
      for (const [name, topic, description, type] of courses) {
        const result = await client.query('INSERT INTO cursos (nombre, tema, descripcion, tipo_curso) VALUES ($1, $2, $3, $4) RETURNING id_curso', [name, topic, description, type]);
        courseIds.push(result.rows[0].id_curso);
      }

      const roomNames = ['Sala Principal', 'Sala Tatami', 'Sala Multiusos'];
      const roomIds = [];
      for (const name of roomNames) {
        const result = await client.query('INSERT INTO salas (nombre) VALUES ($1) RETURNING id_sala', [name]);
        roomIds.push(result.rows[0].id_sala);
      }

      const weeklySchedules = [
        [0, 0, 0, 9, 30, 90, 0], [0, 0, 1, 9, 30, 90, 0], [0, 0, 2, 9, 30, 90, 0], [0, 0, 3, 9, 30, 90, 0], [0, 0, 4, 9, 30, 90, 0],
        [1, 1, 0, 18, 30, 90, 1], [1, 1, 1, 18, 30, 90, 1], [1, 1, 2, 18, 30, 90, 1], [1, 1, 3, 18, 30, 90, 1], [1, 1, 4, 18, 30, 90, 1],
        [2, 2, 0, 17, 0, 90, 2], [2, 3, 2, 17, 0, 90, 2], [3, 4, 1, 16, 30, 90, 0], [3, 4, 3, 16, 30, 90, 0], [4, 5, 4, 20, 0, 90, 1],
        [2, 2, 0, 9, 30, 90, 2],
      ];

      const monday = dateTimeOnWeekday(0, 0, 0).slice(0, 10);
      const scheduledCourseIds = [];
      for (const [courseIndex, instructorIndex, weekday, hour, minute, durationMinutes, roomIndex] of weeklySchedules) {
        const startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
        const endTime = addMinutesToLocal(`2000-01-01T${startTime}`, durationMinutes).slice(11);
        const rule = await client.query('INSERT INTO horarios_recurrentes (id_curso, id_instructor, id_sala, dia_semana, hora_inicio, hora_fin, fecha_inicio) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id_horario_recurrente', [courseIds[courseIndex], instructorIds[instructorIndex], roomIds[roomIndex], weekday + 1, startTime, endTime, monday]);
        for (let weekOffset = 0; weekOffset < 4; weekOffset += 1) {
          const start = dateTimeOnWeekday(weekOffset, weekday, hour, minute);
          const end = addMinutesToLocal(start, durationMinutes);
          const result = await client.query('INSERT INTO cursos_agendados (id_curso, id_instructor, id_sala, fecha_hora, fecha_hora_fin, activo, id_horario_recurrente, fecha_recurrencia) VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7) RETURNING id_curso_agendado', [courseIds[courseIndex], instructorIds[instructorIndex], roomIds[roomIndex], start, end, rule.rows[0].id_horario_recurrente, start.slice(0, 10)]);
          scheduledCourseIds.push(result.rows[0].id_curso_agendado);
        }
      }

      const specialSessions = [
        [5, 5, 1, 5, 10, 3 * 60, 2, true],
        [5, 5, 1, 6, 10, 3 * 60, 2, true],
        [6, 2, 2, 5, 9, 8 * 60, 1, true],
        [7, 7, 3, 4, 15, 3 * 60, 0, true],
        [5, 5, 3, 5, 10, 3 * 60, 2, false],
      ];
      for (const [courseIndex, instructorIndex, weekOffset, weekday, hour, durationMinutes, roomIndex, active] of specialSessions) {
        const start = dateTimeOnWeekday(weekOffset, weekday, hour, 0);
        const end = addMinutesToLocal(start, durationMinutes);
        const result = await client.query('INSERT INTO cursos_agendados (id_curso, id_instructor, id_sala, fecha_hora, fecha_hora_fin, activo) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_curso_agendado', [courseIds[courseIndex], instructorIds[instructorIndex], roomIds[roomIndex], start, end, active]);
        scheduledCourseIds.push(result.rows[0].id_curso_agendado);
      }
      for (const [sessionIndex, scheduledCourseId] of scheduledCourseIds.entries()) {
        for (let attendeeOffset = 0; attendeeOffset < 4; attendeeOffset += 1) await client.query("INSERT INTO inscripciones (id_alumno, id_curso_agendado, estado) VALUES ($1, $2, 'activa')", [studentIds[(sessionIndex * 3 + attendeeOffset * 7) % studentIds.length], scheduledCourseId]);
      }
      await client.query('INSERT INTO dev_support.seed_state (version) VALUES ($1)', [SEED_VERSION]);
      await client.query('COMMIT');
      console.log('Datos de demostración creados: 50 alumnos, 10 instructores, 3 cuentas «Prueba», currículo de Shaolin del Norte con optativas, 3 salas, clases recurrentes, cursos de fin de semana y una actividad cancelada.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  });
}

async function startFrontend() {
  // Desde otro dispositivo, 127.0.0.1 no es este ordenador y el backend solo admite
  // CORS de 127.0.0.1:8000: en --lan la web usa siempre el proxy /api de Vite,
  // aunque el .env.local defina VITE_API_URL (las variables del proceso tienen prioridad).
  if (LAN) process.env.VITE_API_URL = '';
  viteServer = await createViteServer({ root: FRONT_DIRECTORY, server: { host: LISTEN_HOST, port: 8000, strictPort: true } });
  await viteServer.listen();
  console.log('\nAplicación disponible en http://127.0.0.1:8000');
  if (LAN) {
    for (const address of lanAddresses()) console.log(`Desde otros dispositivos de tu red: http://${address}:8000`);
    console.log('Modo --lan activo: cualquiera conectado a esta wifi puede abrir la web. Úsalo solo en redes de confianza y ciérralo con Ctrl+C al terminar.');
  }
  console.log(`Base activa: ${DATABASE_NAME}`);
  console.log('Acceso de demostración: admin@wushu.test / WushuDemo2026!');
  console.log('Alumnos e instructores: su correo y su nombre en minúsculas, sin acentos ni espacios (p. ej. chen.wei@wushu.test / chenwei).');
  console.log('Pulsa Ctrl+C para detener el front y el backend.\n');
}

async function stop() {
  if (closing) return;
  closing = true;
  if (viteServer) await viteServer.close();
  if (backendProcess && backendProcess.exitCode === null) {
    if (process.platform === 'win32') spawn(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `taskkill /pid ${backendProcess.pid} /T /F`], { stdio: 'ignore' });
    else process.kill(-backendProcess.pid, 'SIGTERM');
  }
}

async function main() {
  const configuration = getConfiguration();
  await assertPortFree(8000);
  await assertPortFree(8080);
  if (process.argv.includes('--reset')) await resetDevelopmentDatabase(configuration);
  await prepareDevelopmentDatabase(configuration);
  backendProcess = startBackend(configuration);
  await waitForBackend(backendProcess);
  await seedDatabase(configuration);
  await startFrontend();
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await stop();
    process.exit(0);
  });
}

main().catch(async (error) => {
  console.error(`\nNo se ha podido iniciar el entorno de desarrollo: ${error.message}`);
  await stop();
  process.exit(1);
});
