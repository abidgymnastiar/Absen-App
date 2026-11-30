export const weekdays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function normalize(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function importAttendanceHolidays(
  file: File,
  employees: ReadonlyArray<[string, { name: string }]>
) {
  if (!/\.(xlsx|xls)$/i.test(file.name) || !file.size) {
    throw new Error('Pilih file Excel .xlsx atau .xls yang berisi data.');
  }

  const { read, utils } = await import('xlsx');
  const workbook = read(await file.arrayBuffer());
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = sheet ? utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false }) : [];
  const headers = rows[0]?.map(value => normalize(value)) ?? [];
  const nameColumn = headers.indexOf('nama lengkap');
  const dayColumn = headers.indexOf('hari off rutin');
  if (nameColumn < 0 || dayColumn < 0) {
    throw new Error('Baris pertama di sheet pertama harus memuat Nama Lengkap dan Hari OFF Rutin.');
  }

  const idsByName = new Map<string, string[]>();
  for (const [id, employee] of employees) {
    const name = normalize(employee.name);
    if (!name) continue;
    const ids = idsByName.get(name) ?? [];
    ids.push(id);
    idsByName.set(name, ids);
  }

  const schedules = new Map<string, number>();
  const conflicts = new Set<string>();
  const issues: string[] = [];
  for (const [index, row] of rows.entries()) {
    if (index === 0 || !row.some(value => value.trim())) continue;
    const name = row[nameColumn]?.trim() ?? '';
    const day = normalize(row[dayColumn] ?? '');
    const ids = idsByName.get(normalize(name)) ?? [];
    const weekday = weekdays.findIndex(value => normalize(value) === day);
    const label = `Baris ${index + 1}${name ? ` (${name})` : ''}`;
    if (!name) {
      issues.push(`${label} — nama kosong.`);
    } else if (ids.length !== 1) {
      issues.push(
        `${label} — ${ids.length ? 'nama cocok dengan beberapa karyawan' : 'nama tidak ditemukan dalam periode ini'}.`
      );
    } else if (weekday < 0) {
      issues.push(`${label} — isi Hari OFF Rutin dengan nama hari Senin sampai Minggu.`);
    } else {
      const [id] = ids;
      const previous = schedules.get(id);
      if (previous !== undefined && previous !== weekday) {
        conflicts.add(id);
        issues.push(`${label} — ada lebih dari satu hari libur untuk nama ini di file.`);
      }
      schedules.set(id, weekday);
    }
  }
  for (const id of conflicts) schedules.delete(id);
  return { schedules, issues };
}
