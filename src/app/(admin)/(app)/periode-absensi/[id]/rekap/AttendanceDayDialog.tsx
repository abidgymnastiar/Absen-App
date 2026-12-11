import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  LuArrowLeft,
  LuCalendarDays,
  LuCheck,
  LuChevronDown,
  LuList,
  LuPencil,
  LuPlus,
  LuTrash2,
} from 'react-icons/lu';
import { deleteAttendanceOvertime, saveAttendance, saveAttendanceCorrection } from '../../actions';
import {
  formatOvertimeDuration,
  overtimeLabels,
  type AttendanceOvertime,
  type OvertimeType,
} from '../../overtime';
import {
  attendanceShifts,
  dailyIndicatorEntries,
  formatAttendanceType,
  offsetAttendanceDate,
  permissionLabels,
  resolvePermissionCategory,
  type Attendance,
  type AttendanceDayScans,
  type AttendancePermission,
  type AttendanceStatus,
  type PermissionCategory,
  type PermissionLetterType,
} from '../attendanceData';
import AttendanceFields from '../AttendanceFields';
import { useDialogBackdropDismiss } from './useDialogBackdropDismiss';

const formatWorkDate = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long',
  timeZone: 'UTC',
});
const permissionCategories = Object.keys(permissionLabels) as PermissionCategory[];

export default function AttendanceDayDialog({
  periodId,
  employeeName,
  employeeId,
  date,
  type,
  correction,
  permission,
  importedPermission,
  monthly,
  scheduledHoliday,
  scans,
  employeeRecords,
  workDates,
  overtimeMessage,
  overtimeEntries,
  onInputOvertime,
  onClose,
}: {
  periodId: string;
  employeeName: string;
  employeeId: string;
  date: string;
  type?: string;
  correction?: AttendanceStatus;
  permission?: AttendancePermission;
  importedPermission?: PermissionLetterType;
  monthly: boolean;
  scheduledHoliday: boolean;
  scans?: AttendanceDayScans;
  employeeRecords: Attendance[];
  workDates: ReadonlyMap<string, string>;
  overtimeMessage: string;
  overtimeEntries: AttendanceOvertime[];
  onInputOvertime: (type?: OvertimeType) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const historyTable = useRef<HTMLDivElement>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const backdropDismiss = useDialogBackdropDismiss(pending);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [permissionEditor, setPermissionEditor] = useState<
    { kind: 'category' } | { kind: 'note'; note: string } | null
  >(null);
  const permissionOptionsId = useId();
  const permissionTrigger = useRef<HTMLButtonElement>(null);
  const firstPermissionOption = useRef<HTMLButtonElement>(null);
  const permissionNoteInput = useRef<HTMLTextAreaElement>(null);
  const showingPermissionOptions = permissionEditor?.kind === 'category';
  const editingPermissionNote = permissionEditor?.kind === 'note';
  const selectedPermission = resolvePermissionCategory(permission, importedPermission);
  const [overtimeToDelete, setOvertimeToDelete] = useState<OvertimeType | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const regularOvertime = overtimeEntries.find(entry => entry.type === 'LB');
  const totalOvertimeMinutes = overtimeEntries.reduce((total, entry) => total + entry.minutes, 0);
  const workDateRecords = employeeRecords.filter(
    record => (workDates.get(record.id) ?? record.date) === date
  );
  const records = type
    ? workDateRecords.filter(record => record.attendanceType.trim().toLowerCase() === type)
    : workDateRecords;
  const displayedRecords = showHistory ? employeeRecords : records;
  const editing = records.find(record => record.id === editingId);

  const shift = scans?.shift;
  const missingScan =
    !monthly && !type && scans && scans.masuk !== scans.keluar && records.length
      ? scans.masuk
        ? 'Pulang'
        : 'Masuk'
      : undefined;
  const addingScan = adding && missingScan;
  const nextDate = offsetAttendanceDate(date, 1);
  const previousDate = offsetAttendanceDate(date, -1);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (showingPermissionOptions) firstPermissionOption.current?.focus();
    if (editingPermissionNote) permissionNoteInput.current?.focus();
  }, [showingPermissionOptions, editingPermissionNote]);

  useEffect(() => {
    const region = historyTable.current;
    const row = region?.querySelector('tr[data-selected-date]');
    if (!showHistory || !region || !row) return;

    const headerHeight = region.querySelector('thead')?.getBoundingClientRect().height ?? 0;
    region.scrollTop +=
      row.getBoundingClientRect().top - region.getBoundingClientRect().top - headerHeight;
  }, [showHistory, date]);

  useEffect(() => {
    const confirmation = deleteDialog.current;
    if (overtimeToDelete && confirmation && !confirmation.open) confirmation.showModal();
  }, [overtimeToDelete]);

  async function removeOvertime() {
    if (!overtimeToDelete || pending) return;
    setPending(true);
    setDeleteError('');
    setMessage('');
    try {
      await deleteAttendanceOvertime(periodId, { employeeId, date, type: overtimeToDelete });
      deleteDialog.current?.close();
      setMessage('Catatan lembur dihapus.');
    } catch {
      setDeleteError('Catatan lembur gagal dihapus. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || pending) return;

    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      await saveAttendance(periodId, editing.id, form);
      setEditingId(null);
      setMessage('Perubahan absensi tersimpan.');
    } catch {
      setError('Perubahan gagal disimpan. Periksa data dan coba lagi.');
    } finally {
      setPending(false);
    }
  }

  async function addMissingScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const source = records[0];
    if (pending || !missingScan || !source) return;

    const form = new FormData(event.currentTarget);
    form.set('employeeId', employeeId);
    form.set('employeeName', employeeName || source.employeeName);
    form.set('site', source.site);
    form.set('department', source.department);
    form.set('position', source.position);
    form.set('attendanceType', missingScan);
    form.set('description', 'Scan dilengkapi manual');

    setPending(true);
    setError('');
    try {
      await saveAttendance(periodId, null, form);
      setAdding(false);
      setMessage(
        `Scan ${missingScan.toLowerCase()} tersimpan. Status dihitung ulang dari pasangan scan.`
      );
      router.refresh();
    } catch {
      setError('Scan gagal disimpan. Periksa tanggal dan jamnya.');
    } finally {
      setPending(false);
    }
  }

  function openPermissionEditor(editor: NonNullable<typeof permissionEditor>) {
    setMessage('');
    setError('');
    setPermissionEditor(editor);
  }

  function closePermissionOptions() {
    setPermissionEditor(null);
    permissionTrigger.current?.focus();
  }

  async function changeStatus(
    status: AttendanceStatus | null,
    note?: string,
    category?: PermissionCategory
  ) {
    if (pending) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      await saveAttendanceCorrection(periodId, employeeId, date, status, note, category);
      setPermissionEditor(null);
      setMessage(
        status === 'I'
          ? correction === 'I'
            ? 'Perubahan izin tersimpan.'
            : 'Izin tersimpan.'
          : 'Status harian tersimpan.'
      );
    } catch {
      setError('Status gagal disimpan. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <dialog
        {...backdropDismiss}
        ref={dialog}
        className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-2xl overflow-y-auto rounded-lg bg-card text-default-800 backdrop:bg-black/50"
        aria-labelledby="attendance-day-title"
        onClose={onClose}
        onCancel={event => {
          if (pending) event.preventDefault();
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-default-200 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <h2 id="attendance-day-title" className="text-base font-semibold">
              {showHistory
                ? 'Riwayat Absensi Pegawai'
                : addingScan
                  ? `Tambah Scan ${missingScan}`
                  : editing
                    ? 'Edit Catatan Absensi'
                    : type
                      ? 'Catatan Absensi Duplikat'
                      : 'Catatan Absensi Harian'}
            </h2>
            <p className="text-sm text-default-600">
              {employeeName || employeeId}
              {showHistory ? (
                <span> · {employeeRecords.length} catatan dalam periode ini</span>
              ) : (
                <>
                  {' · '}
                  <time dateTime={date}>{date}</time>
                  {shift && (
                    <span>
                      {' '}
                      · Shift {shift} ({attendanceShifts[shift].label})
                    </span>
                  )}
                  {type && <span className="capitalize"> · {type}</span>}
                </>
              )}
            </p>
          </div>
          {!addingScan && !editing && (
            <button
              type="button"
              className="btn btn-sm border border-default-200"
              disabled={pending}
              onClick={() => setShowHistory(value => !value)}
            >
              {showHistory ? (
                <>
                  <LuArrowLeft className="size-4" aria-hidden="true" /> Kembali ke harian
                </>
              ) : (
                <>
                  <LuList className="size-4" aria-hidden="true" /> Riwayat Absensi
                </>
              )}
            </button>
          )}
        </div>
        {addingScan ? (
          <form onSubmit={addMissingScan}>
            <div className="space-y-3 p-5">
              <p className="text-sm text-default-600">
                {missingScan === 'Pulang'
                  ? 'Isi tanggal dan jam pulang sebenarnya. Jika pulang setelah tengah malam, pilih tanggal berikutnya.'
                  : 'Isi tanggal dan jam masuk sebenarnya. Jika ini pasangan scan pulang shift malam, pilih tanggal sebelumnya.'}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span>Tanggal scan</span>
                  <input
                    className="form-input"
                    type="date"
                    name="date"
                    min={missingScan === 'Masuk' ? previousDate : date}
                    max={missingScan === 'Pulang' ? nextDate : date}
                    defaultValue={
                      missingScan === 'Pulang' && shift === 'Malam' ? nextDate : date
                    }
                    required
                    disabled={pending}
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span>Jam scan</span>
                  <input
                    className="form-input"
                    type="time"
                    name="time"
                    step={1}
                    required
                    disabled={pending}
                  />
                </label>
              </div>
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-default-200 px-5 py-3">
              <button
                type="button"
                className="btn btn-sm border border-default-200"
                disabled={pending}
                onClick={() => {
                  setError('');
                  setAdding(false);
                }}
              >
                Batal
              </button>
              <button type="submit" className="btn btn-sm bg-primary text-white" disabled={pending}>
                {pending ? 'Menyimpan…' : 'Simpan scan'}
              </button>
            </div>
          </form>
        ) : editing ? (
          <form onSubmit={submit}>
            <div className="space-y-3 p-5">
              <AttendanceFields key={editing.id} record={editing} />
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-default-200 px-5 py-3">
              <button
                type="button"
                className="btn btn-sm border border-default-200"
                disabled={pending}
                onClick={() => setEditingId(null)}
              >
                Batal
              </button>
              <button type="submit" className="btn btn-sm bg-primary text-white" disabled={pending}>
                {pending ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        ) : (
          <>
            {!showHistory && (
              <>
                <div className="space-y-2 border-b border-default-200 px-5 py-3">
                  <p className="text-sm font-medium">Status harian</p>
                  {!regularOvertime && overtimeEntries.some(entry => entry.type === 'L') && (
                    <p className="text-sm text-success">Hadir otomatis dari catatan lembur.</p>
                  )}
                  {overtimeMessage && (
                    <p role="status" className="text-sm text-success">
                      {overtimeMessage}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Status harian">
                    {dailyIndicatorEntries
                      .filter(([code]) =>
                        monthly ? code === 'H' || code === 'POT' : code !== 'POT'
                      )
                      .map(([code, { label, color }]) => (
                        <button
                          key={code}
                          ref={code === 'I' ? permissionTrigger : undefined}
                          type="button"
                          className={`btn btn-sm ${color} ${correction === code ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                          aria-pressed={correction === code}
                          aria-expanded={code === 'I' ? showingPermissionOptions : undefined}
                          aria-controls={
                            code === 'I' && showingPermissionOptions
                              ? permissionOptionsId
                              : undefined
                          }
                          disabled={
                            pending || !employeeId || (code === 'I' && editingPermissionNote)
                          }
                          onClick={() => {
                            if (code !== 'I') void changeStatus(code);
                            else if (showingPermissionOptions) closePermissionOptions();
                            else openPermissionEditor({ kind: 'category' });
                          }}
                        >
                          {code} · {monthly && code === 'H' ? 'Hadir' : label}
                          {code === 'I' && <LuChevronDown className="size-4" aria-hidden="true" />}
                        </button>
                      ))}
                    {!monthly && (
                      <button
                        type="button"
                        className="btn btn-sm border border-default-200"
                        aria-pressed={correction === undefined}
                        disabled={pending || correction === undefined}
                        onClick={() => changeStatus(null)}
                      >
                        {scheduledHoliday ? 'Otomatis · Libur terjadwal' : 'Otomatis dari scan'}
                      </button>
                    )}
                  </div>
                  {showingPermissionOptions && (
                    <div
                      id={permissionOptionsId}
                      role="group"
                      aria-label="Jenis izin"
                      className="w-full overflow-hidden rounded-md border border-default-200 bg-card sm:w-fit"
                      onKeyDown={event => {
                        if (event.key === 'Escape' && !pending) {
                          event.preventDefault();
                          closePermissionOptions();
                        }
                      }}
                    >
                      {permissionCategories.map((category, index) => {
                        const selected = correction === 'I' && category === selectedPermission;
                        return (
                          <button
                            key={category}
                            ref={index === 0 ? firstPermissionOption : undefined}
                            type="button"
                            aria-current={selected ? true : undefined}
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-start text-sm text-default-800 hover:bg-default-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-wait aria-[current=true]:bg-primary/10"
                            disabled={pending}
                            onClick={() => {
                              if (correction === 'I' && category === permission?.category) {
                                closePermissionOptions();
                              } else {
                                void changeStatus('I', permission?.note, category);
                              }
                            }}
                          >
                            {permissionLabels[category]}
                            {selected && (
                              <LuCheck
                                className="size-4 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {permissionEditor?.kind === 'note' && (
                    <form
                      className="space-y-2"
                      onSubmit={event => {
                        event.preventDefault();
                        if (permissionEditor.note.trim() !== (permission?.note ?? '')) {
                          void changeStatus('I', permissionEditor.note, permission?.category);
                        }
                      }}
                    >
                      <label className="block space-y-1 text-sm">
                        <span>Keterangan izin (opsional)</span>
                        <textarea
                          ref={permissionNoteInput}
                          name="note"
                          className="form-input"
                          rows={2}
                          maxLength={500}
                          value={permissionEditor.note}
                          onChange={event =>
                            setPermissionEditor({ kind: 'note', note: event.target.value })
                          }
                          disabled={pending}
                        />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="btn btn-sm border border-default-200"
                          disabled={pending}
                          onClick={() => {
                            setPermissionEditor(null);
                            setError('');
                          }}
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="btn btn-sm bg-primary text-white"
                          disabled={
                            pending || permissionEditor.note.trim() === (permission?.note ?? '')
                          }
                        >
                          {pending ? 'Menyimpan…' : 'Simpan keterangan'}
                        </button>
                      </div>
                    </form>
                  )}
                  {correction === 'I' && !editingPermissionNote && (
                    <div className="overflow-hidden rounded-md border border-default-200">
                      <table className="w-full table-fixed text-sm">
                        <thead className="bg-default-100 text-default-700">
                          <tr>
                            <th scope="col" className="px-3 py-2 text-start">
                              Keterangan izin
                            </th>
                            <th scope="col" className="w-28 px-3 py-2 text-end">
                              Aksi
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="whitespace-pre-wrap break-words px-3 py-2">
                              <span className="block font-medium">
                                {permissionLabels[selectedPermission]}
                              </span>
                              {permission?.note && <span className="block">{permission.note}</span>}
                            </td>
                            <td className="px-3 py-2 text-end">
                              <button
                                type="button"
                                className="btn btn-sm border border-default-200"
                                disabled={pending}
                                aria-label="Edit keterangan izin"
                                onClick={() =>
                                  openPermissionEditor({
                                    kind: 'note',
                                    note: permission?.note ?? '',
                                  })
                                }
                              >
                                <LuPencil className="size-4" aria-hidden="true" /> Edit
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                  {monthly && correction !== undefined && (
                    <button
                      type="button"
                      className="btn btn-sm border border-default-200"
                      disabled={pending}
                      onClick={() => changeStatus(null)}
                    >
                      Reset ke status otomatis
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm bg-info/10 text-info"
                    aria-haspopup="dialog"
                    disabled={pending}
                    onClick={() => onInputOvertime('LB')}
                  >
                    LB · Lembur Biasa
                    {regularOvertime && ` · ${formatOvertimeDuration(regularOvertime.minutes)}`}
                  </button>
                  {error && (
                    <p role="alert" className="text-sm text-danger">
                      {error}
                    </p>
                  )}
                </div>
                {missingScan && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-default-200 bg-warning/10 px-5 py-3">
                    <p className="text-sm text-default-700">
                      Scan {missingScan.toLowerCase()} belum ditemukan. Lengkapi jika jam sebenarnya
                      diketahui.
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm border border-default-200 bg-card"
                      disabled={pending}
                      onClick={() => {
                        setError('');
                        setMessage('');
                        setAdding(true);
                      }}
                    >
                      <LuPlus className="size-4" aria-hidden="true" />
                      Tambah scan {missingScan.toLowerCase()}
                    </button>
                  </div>
                )}
              </>
            )}
            {showHistory && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/15 bg-primary/5 px-5 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <LuCalendarDays className="size-4 text-primary" aria-hidden="true" />
                  <span>
                    Tanggal kerja dipilih{' '}
                    <time dateTime={date} className="font-semibold text-heading">
                      {formatWorkDate.format(new Date(date))}
                    </time>
                  </span>
                </div>
                <span className="text-default-600">
                  {workDateRecords.length
                    ? `${workDateRecords.length} catatan scan`
                    : 'Belum ada scan untuk tanggal ini'}
                </span>
              </div>
            )}
            <div
              key={showHistory ? 'history' : 'day'}
              ref={showHistory ? historyTable : undefined}
              className={showHistory ? 'max-h-[60dvh] overflow-auto' : 'overflow-x-auto'}
              role={showHistory ? 'region' : undefined}
              aria-label={showHistory ? 'Daftar scan pegawai' : undefined}
              tabIndex={showHistory ? 0 : undefined}
            >
              <table
                className="min-w-full divide-y divide-default-200 text-sm"
                aria-label={showHistory ? 'Riwayat scan pada periode ini' : 'Catatan terkait'}
              >
                <thead
                  className={`bg-default-100 text-default-700 ${showHistory ? 'sticky top-0' : ''}`}
                >
                  <tr>
                    <th scope="col" className="whitespace-nowrap px-4 py-2 text-start">
                      {showHistory ? 'Tanggal Scan' : 'Tanggal'}
                    </th>
                    <th scope="col" className="whitespace-nowrap px-4 py-2 text-start">
                      Jam Scan
                    </th>
                    <th scope="col" className="whitespace-nowrap px-4 py-2 text-start">
                      Jenis Absen
                    </th>
                    <th scope="col" className="px-4 py-2 text-start">
                      Keterangan
                    </th>
                    {showHistory ? (
                      <th scope="col" className="whitespace-nowrap px-4 py-2 text-start">
                        Tanggal Kerja
                      </th>
                    ) : (
                      <th scope="col" className="px-4 py-2 text-end">
                        Aksi
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-default-200">
                  {displayedRecords.map((record, index) => {
                    const workDate = workDates.get(record.id) ?? record.date;
                    const selectedDate = showHistory && date === workDate;
                    return (
                      <tr
                        key={record.id}
                        data-selected-date={selectedDate ? date : undefined}
                        className={selectedDate ? 'bg-primary/10' : undefined}
                      >
                        <td className="whitespace-nowrap px-4 py-2">{record.date || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-2">{record.time || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-2">
                          {formatAttendanceType(record.attendanceType) || '—'}
                        </td>
                        <td className="min-w-28 break-words px-4 py-2">
                          {record.description || '—'}
                        </td>
                        {showHistory ? (
                          <td
                            className={`whitespace-nowrap px-4 py-2 ${selectedDate ? 'font-semibold text-primary' : ''}`}
                          >
                            {workDate || '—'}
                          </td>
                        ) : (
                          <td className="px-4 py-2 text-end">
                            <button
                              type="button"
                              className="btn btn-sm border border-default-200"
                              aria-label={`Edit catatan ${index + 1}`}
                              disabled={pending}
                              onClick={() => {
                                setError('');
                                setMessage('');
                                setEditingId(record.id);
                              }}
                            >
                              <LuPencil className="size-4" aria-hidden="true" /> Edit
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {displayedRecords.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-3">
                        {showHistory
                          ? 'Belum ada catatan scan pegawai pada periode ini.'
                          : 'Belum ada catatan scan pada tanggal ini.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {!showHistory && (
              <section className="border-t border-default-200 px-5 py-4">
                <h3 id="attendance-day-overtime-title" className="mb-2 text-sm font-semibold">
                  Rincian Lembur
                </h3>
                <div className="overflow-hidden rounded-md border border-default-200">
                  <table
                    aria-labelledby="attendance-day-overtime-title"
                    className="w-full divide-y divide-default-200 text-sm"
                  >
                    <thead className="bg-default-100 text-default-700">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-start">
                          Jenis Lembur
                        </th>
                        <th scope="col" className="px-3 py-2 text-end">
                          Durasi
                        </th>
                        {overtimeEntries.length > 0 && (
                          <th scope="col" className="px-3 py-2 text-end">
                            Aksi
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-default-200">
                      {overtimeEntries.map(({ type, minutes }) => (
                        <tr key={type}>
                          <th scope="row" className="px-3 py-2 text-start font-medium">
                            {overtimeLabels[type]}
                          </th>
                          <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums">
                            {formatOvertimeDuration(minutes)}
                          </td>
                          <td className="px-3 py-2 text-end">
                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                className="btn btn-sm border border-default-200"
                                aria-label={`Edit ${overtimeLabels[type]}`}
                                aria-haspopup="dialog"
                                disabled={pending}
                                onClick={() => onInputOvertime(type)}
                              >
                                <LuPencil className="size-4" aria-hidden="true" /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm border border-danger/25 text-danger"
                                aria-label={`Hapus ${overtimeLabels[type]}`}
                                aria-haspopup="dialog"
                                disabled={pending}
                                onClick={() => {
                                  setDeleteError('');
                                  setOvertimeToDelete(type);
                                }}
                              >
                                <LuTrash2 className="size-4" aria-hidden="true" /> Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {overtimeEntries.length === 0 && (
                        <tr>
                          <td colSpan={2} className="px-3 py-2 text-default-600">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span>Belum ada catatan lembur untuk tanggal ini.</span>
                              <button
                                type="button"
                                className="btn btn-sm bg-primary text-white"
                                aria-haspopup="dialog"
                                disabled={pending}
                                onClick={() => onInputOvertime()}
                              >
                                <LuPlus className="size-4" aria-hidden="true" /> Tambah Lembur
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                    {overtimeEntries.length > 0 && (
                      <tfoot className="bg-default-100 font-semibold">
                        <tr>
                          <th scope="row" className="px-3 py-2 text-start">
                            Total
                          </th>
                          <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums">
                            {formatOvertimeDuration(totalOvertimeMinutes)}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </section>
            )}
            <div className="flex items-center justify-end gap-3 border-t border-default-200 px-5 py-3">
              {!showHistory && message && (
                <p role="status" className="me-auto text-sm text-success">
                  {message}
                </p>
              )}
              <button
                type="button"
                className="btn btn-sm border border-default-200"
                disabled={pending}
                onClick={() => dialog.current?.close()}
              >
                Tutup
              </button>
            </div>
          </>
        )}
      </dialog>
      <dialog
        {...backdropDismiss}
        ref={deleteDialog}
        role="alertdialog"
        aria-labelledby="delete-overtime-title"
        aria-describedby="delete-overtime-description"
        className="fixed inset-0 m-auto w-11/12 max-w-sm rounded-lg bg-card text-default-800 shadow-lg backdrop:bg-black/50"
        onClose={() => setOvertimeToDelete(null)}
        onCancel={event => {
          if (pending) event.preventDefault();
        }}
      >
        <div className="space-y-2 p-5">
          <h3 id="delete-overtime-title" className="font-semibold">
            Hapus catatan lembur?
          </h3>
          <p id="delete-overtime-description" className="text-sm">
            {overtimeToDelete &&
              `${overtimeLabels[overtimeToDelete]} untuk ${employeeName || employeeId} pada ${formatWorkDate.format(new Date(date))} akan dihapus.`}
          </p>
          {deleteError && (
            <p role="alert" className="text-sm text-danger">
              {deleteError}
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-default-200 px-5 py-3">
          <button
            type="button"
            className="btn btn-sm border border-default-200"
            disabled={pending}
            onClick={() => deleteDialog.current?.close()}
          >
            Batal
          </button>
          <button
            type="button"
            className="btn btn-sm bg-danger text-white"
            disabled={pending}
            onClick={removeOvertime}
          >
            {pending ? 'Menghapus…' : 'Hapus Lembur'}
          </button>
        </div>
      </dialog>
    </>
  );
}
