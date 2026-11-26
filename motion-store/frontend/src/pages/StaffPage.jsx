// STAFF_PHASE1: attendance, rotating days off, employees, report, settings (docs/STAFF_PAYROLL_PLAN.md)
import React, { useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient';
import ExportButtons from '../components/ExportButtons';
import { getCompanyInfo } from '../utils/reportExport';
import { Clock, CalendarDays, Users, BarChart3, Settings, Save, ChevronRight, ChevronLeft, Plus, Trash2, X, Wallet, Banknote } from 'lucide-react';

const listOf = (d) => (Array.isArray(d) ? d : (d?.results || []));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const monthStart = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; };
const hm = (m) => { m = Number(m || 0); if (!m) return '—'; const h = Math.floor(m / 60); const r = m % 60; return h ? `${h}س ${r ? r + 'د' : ''}`.trim() : `${r}د`; };
const errOf = (e) => { const d = e.response?.data; if (!d) return e.message; if (d.detail) return d.detail; return Object.values(d).flat().join(' - '); };
// JS getDay(): 0=Sunday. Backend weekday(): 0=Monday.
const WD = ['الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت', 'الحد'];
const pyWeekday = (s) => (parse(s).getDay() + 6) % 7;
const weekStartOf = (s, ws) => addDays(s, -((pyWeekday(s) - ws + 7) % 7));

// SALARY_LOCK: salaries show only after a manager password; the server checks this token on every salary request
let SALARY_TOKEN = '';
let SALARY_HOOKED = false;
const hookSalary = () => {
  if (SALARY_HOOKED) return;
  SALARY_HOOKED = true;
  axiosClient.interceptors.request.use((cfg) => { if (SALARY_TOKEN) { cfg.headers = cfg.headers || {}; cfg.headers['X-Salary-Token'] = SALARY_TOKEN; } return cfg; });
};

const STATUSES = [['', '— لسه —'], ['PRESENT', 'حاضر'], ['ABSENT', 'غياب'], ['LEAVE_PAID', 'إجازة بأجر'], ['LEAVE_UNPAID', 'إجازة من غير أجر'], ['OFF', 'إجازته'], ['HOLIDAY', 'عطلة رسمية']];
const PAY = { MONTHLY: 'شهري ثابت', WEEKLY: 'أسبوعي ثابت', DAILY: 'يومية' };
const input = 'h-9 px-2 border border-slate-300 rounded-lg text-sm bg-white';
const BTN_COLORS = { emerald: 'bg-emerald-600 hover:bg-emerald-700', slate: 'bg-slate-600 hover:bg-slate-700', sky: 'bg-sky-600 hover:bg-sky-700' };
const btn = (c = 'emerald') => `h-9 px-3 rounded-lg text-xs font-black text-white ${BTN_COLORS[c]} disabled:opacity-50 cursor-pointer inline-flex items-center gap-1`;

function Box({ msg, err }) {
  return (<>
    {msg && <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 p-2 rounded-lg text-sm font-bold">{msg}</div>}
    {err && <div className="bg-rose-50 border border-rose-300 text-rose-800 p-2 rounded-lg text-sm font-bold whitespace-pre-line">{err}</div>}
  </>);
}

// ---------------------------------------------------------------- attendance of one day
function AttendanceTab({ settings }) {
  const [date, setDate] = useState(today());
  const [sheet, setSheet] = useState({ rows: [], holiday: '' });
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const manualOT = settings?.overtime_mode === 'MANUAL';
  const load = async (d = date) => {
    setErr('');
    try { const r = await axiosClient.get(`/staff/attendance/?date=${d}`); setSheet(r.data); setRows(r.data.rows.map((x) => ({ ...x }))); } catch (e) { setErr(errOf(e)); }
  };
  useEffect(() => { load(date); }, [date]);
  const upd = (i, k, v) => setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v, dirty: true } : r)));
  const asUsual = (i) => setRows((p) => p.map((r, j) => (j === i ? { ...r, status: 'PRESENT', check_in: r.start_time, check_out: r.end_time, dirty: true } : r)));
  const allUsual = () => setRows((p) => p.map((r) => (r.locked || r.status ? r : { ...r, status: 'PRESENT', check_in: r.start_time, check_out: r.end_time, dirty: true })));
  const save = async () => {
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await axiosClient.post('/staff/attendance/', { date, rows: rows.map((x) => ({ employee_id: x.employee_id, status: x.status, check_in: x.check_in, check_out: x.check_out, overtime_minutes: x.overtime_minutes, notes: x.notes })) });
      setSheet(r.data); setRows(r.data.rows.map((x) => ({ ...x }))); setMsg(`اتحفظ ✅ (${r.data.saved} موظف)`); setTimeout(() => setMsg(''), 3500);
    } catch (e) { setErr(errOf(e)); } finally { setBusy(false); }
  };
  const blanks = rows.filter((r) => !r.status).length;
  const dirty = rows.some((r) => r.dirty);
  return (
    <div className="space-y-3">
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-2">
        <button className={btn('slate')} onClick={() => setDate(addDays(date, -1))}><ChevronRight size={14} /></button>
        <input type="date" className={input} value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className={btn('slate')} disabled={date >= today()} onClick={() => setDate(addDays(date, 1))}><ChevronLeft size={14} /></button>
        <span className="text-sm font-bold text-slate-600">{WD[pyWeekday(date)]}</span>
        {sheet.holiday && <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-xs font-black">عطلة رسمية: {sheet.holiday}</span>}
        <div className="flex-1" />
        {blanks > 0 && <span className="text-xs font-bold text-rose-600">{blanks} موظف لسه ماتسجلوش</span>}
        <button className={btn('sky')} onClick={allUsual}>الكل زي ميعاده</button>
        <button className={btn()} disabled={busy || !dirty} onClick={save}><Save size={14} /> {busy ? 'جاري الحفظ...' : 'حفظ'}</button>
      </div>
      <Box msg={msg} err={err} />
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>
            {['الموظف', 'الميعاد', 'الحالة', 'الحضور', 'الانصراف', 'تأخير', 'خروج بدري', 'إضافي', 'ملاحظة', ''].map((h) => <th key={h} className="p-2 text-start font-bold">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const present = r.status === 'PRESENT';
              return (
                <tr key={r.employee_id} className={`border-t border-slate-100 ${r.locked ? 'bg-slate-50 opacity-70' : ''} ${!r.status ? 'bg-rose-50/40' : ''}`}>
                  <td className="p-2 font-bold">{r.name}<div className="text-[11px] text-slate-400 font-normal">{r.job_title}{r.is_off_day ? ' · إجازته النهارده' : ''}</div></td>
                  <td className="p-2 text-xs text-slate-500 whitespace-nowrap">{r.start_time} ← {r.end_time}</td>
                  <td className="p-2"><select className={input} disabled={r.locked} value={r.status} onChange={(e) => upd(i, 'status', e.target.value)}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
                  <td className="p-2"><input type="time" className={input} disabled={r.locked || !present} value={r.check_in} onChange={(e) => upd(i, 'check_in', e.target.value)} /></td>
                  <td className="p-2"><input type="time" className={input} disabled={r.locked || !present} value={r.check_out} onChange={(e) => upd(i, 'check_out', e.target.value)} /></td>
                  <td className={`p-2 text-xs font-bold ${r.late_minutes ? 'text-rose-600' : 'text-slate-400'}`}>{r.dirty ? '…' : hm(r.late_minutes)}</td>
                  <td className={`p-2 text-xs font-bold ${r.early_minutes ? 'text-amber-600' : 'text-slate-400'}`}>{r.dirty ? '…' : hm(r.early_minutes)}</td>
                  <td className="p-2 text-xs font-bold text-emerald-700">{manualOT
                    ? <input type="number" min="0" className={`${input} w-20`} disabled={r.locked || !present} value={r.overtime_minutes || ''} placeholder="دقايق" onChange={(e) => upd(i, 'overtime_minutes', e.target.value)} />
                    : (r.dirty ? '…' : hm(r.overtime_minutes))}</td>
                  <td className="p-2"><input className={`${input} w-32`} disabled={r.locked} value={r.notes} onChange={(e) => upd(i, 'notes', e.target.value)} /></td>
                  <td className="p-2 whitespace-nowrap">{!r.locked && <>
                    <button className="text-xs font-bold text-sky-700 hover:underline mx-1 cursor-pointer" onClick={() => asUsual(i)}>زي ميعاده</button>
                    <button className="text-xs font-bold text-rose-700 hover:underline mx-1 cursor-pointer" onClick={() => upd(i, 'status', 'ABSENT')}>غياب</button>
                  </>}{r.locked && <span className="text-[11px] text-slate-400">مقفول (مرتب معتمد)</span>}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan="10" className="p-6 text-center text-slate-400">مفيش موظفين. ضيفهم من تبويب «الموظفين».</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-400">التأخير والخروج بدري والإضافي بيتحسبوا بعد الحفظ. اليوم اللي «لسه» مابيتحسبش غياب.</p>
    </div>
  );
}

// ---------------------------------------------------------------- rotating days off
function RosterTab({ settings }) {
  const ws = Number(settings?.week_start ?? 5);
  const [start, setStart] = useState(weekStartOf(today(), ws));
  const [data, setData] = useState({ days: [], rows: [], warnings: [], holidays: {} });
  const [err, setErr] = useState('');
  const load = async (s = start) => { try { const r = await axiosClient.get(`/staff/roster/?start=${s}`); setData(r.data); setErr(''); } catch (e) { setErr(errOf(e)); } };
  useEffect(() => { load(start); }, [start]);
  const toggle = async (row, day, on) => {
    if (row.fixed_off_weekday !== null && row.fixed_off_weekday !== undefined) return;
    try { await axiosClient.post('/staff/roster/', { employee_id: row.employee_id, date: day, off: on }); load(); } catch (e) { setErr(errOf(e)); }
  };
  return (
    <div className="space-y-3">
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-2">
        <button className={btn('slate')} onClick={() => setStart(addDays(start, -7))}><ChevronRight size={14} /> الأسبوع اللي فات</button>
        <span className="text-sm font-black">من {start} لـ {addDays(start, 6)}</span>
        <button className={btn('slate')} onClick={() => setStart(addDays(start, 7))}>الأسبوع الجاي <ChevronLeft size={14} /></button>
      </div>
      <Box err={err} />
      {data.warnings.length > 0 && <div className="bg-amber-50 border border-amber-300 text-amber-800 p-2 rounded-lg text-xs font-bold space-y-1">{data.warnings.map((w) => <div key={w}>⚠️ {w}</div>)}</div>}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-2 text-start">الموظف</th>
            {data.days.map((d) => <th key={d} className={`p-2 text-center ${data.holidays[d] ? 'text-amber-700' : ''}`}>{WD[pyWeekday(d)]}<div className="font-normal">{d.slice(5)}</div>{data.holidays[d] && <div className="text-[10px]">{data.holidays[d]}</div>}</th>)}
          </tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.employee_id} className="border-t border-slate-100">
              <td className="p-2 font-bold">{r.name}<div className="text-[11px] text-slate-400 font-normal">{r.fixed_off_weekday !== null && r.fixed_off_weekday !== undefined ? `إجازة ثابتة: ${WD[r.fixed_off_weekday]}` : `${r.off_days_per_week} يوم في الأسبوع`}</div></td>
              {r.off.map((on, k) => <td key={k} className="p-2 text-center">
                <button onClick={() => toggle(r, data.days[k], !on)} className={`w-9 h-9 rounded-lg text-xs font-black cursor-pointer ${on ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}>{on ? 'إجازة' : '—'}</button>
              </td>)}
            </tr>))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-400">دوس على المربع علشان تحط أو تشيل يوم الإجازة. الموظف اللي إجازته ثابتة بتتحط لوحدها.</p>
    </div>
  );
}

// ---------------------------------------------------------------- employees
const emptyEmp = () => ({ name: '', phone: '', job_title: '', hire_date: '', is_active: true, pay_type: 'MONTHLY', salary: '', start_time: '10:00', end_time: '22:00', off_days_per_week: 1, fixed_off_weekday: '', user: '', notes: '' });
function EmployeesTab({ onChange, salaryOpen }) {
  const [list, setList] = useState([]); const [users, setUsers] = useState([]);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const load = async () => {
    try { const r = await axiosClient.get('/staff/employees/'); setList(listOf(r.data)); } catch (e) { setErr(errOf(e)); }
    try { const u = await axiosClient.get('/users/'); setUsers(listOf(u.data)); } catch (e) { setUsers([]); }
  };
  useEffect(() => { load(); }, []);
  const save = async () => {
    setBusy(true); setErr('');
    const body = { ...form, hire_date: form.hire_date || null, user: form.user || null, fixed_off_weekday: form.fixed_off_weekday === '' ? null : Number(form.fixed_off_weekday), salary: form.salary || '0' };
    if (!salaryOpen) delete body.salary;
    try {
      if (form.id) await axiosClient.put(`/staff/employees/${form.id}/`, body); else await axiosClient.post('/staff/employees/', body);
      setForm(null); setMsg('اتحفظ ✅'); setTimeout(() => setMsg(''), 3000); await load(); onChange && onChange();
    } catch (e) { setErr(errOf(e)); } finally { setBusy(false); }
  };
  const remove = async (e1) => {
    if (!window.confirm(`متأكد إنك عايز تشيل ${e1.name}؟ لو ليه حضور هيتوقف بس.`)) return;
    try { const r = await axiosClient.delete(`/staff/employees/${e1.id}/`); setMsg(r.data?.detail || 'اتشال ✅'); await load(); } catch (e) { setErr(errOf(e)); }
  };
  const removeForGood = async (e1) => {  // STAFF_DELETE
    if (!window.confirm(`حذف ${e1.name} نهائي؟\nالحضور بتاعه هيتمسح كمان، ومش هينفع ترجّعه.`)) return;
    const pw = window.prompt('اكتب باسورد المدير للحذف النهائي:'); if (!pw) return;
    try { const r = await axiosClient.delete(`/staff/employees/${e1.id}/?permanent=1`, { data: { manager_password: pw } }); setMsg(r.data?.detail || 'اتمسح ✅'); await load(); onChange && onChange(); } catch (e) { setErr(errOf(e)); }
  };
  const F = (k, label, el) => <label className="text-xs font-bold text-slate-600 space-y-1 block">{label}{el}</label>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><button className={btn()} onClick={() => setForm(emptyEmp())}><Plus size={14} /> موظف جديد</button></div>
      <Box msg={msg} err={!form ? err : ''} />
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{['الاسم', 'الوظيفة', 'التليفون', 'نوع المرتب', 'المرتب', 'الميعاد', 'الإجازة', 'الحالة', ''].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
          <tbody>{list.map((e1) => (
            <tr key={e1.id} className={`border-t border-slate-100 ${e1.is_active ? '' : 'opacity-50'}`}>
              <td className="p-2 font-bold">{e1.name}{e1.user_name && <div className="text-[11px] text-slate-400 font-normal">حساب: {e1.user_name}</div>}</td>
              <td className="p-2">{e1.job_title}</td><td className="p-2">{e1.phone}</td><td className="p-2">{PAY[e1.pay_type]}</td>
              <td className="p-2 font-bold">{e1.salary === null || e1.salary === undefined ? <span className="text-slate-400">🔒 •••</span> : Number(e1.salary).toLocaleString('en-US')}</td>
              <td className="p-2 text-xs">{String(e1.start_time).slice(0, 5)} ← {String(e1.end_time).slice(0, 5)}</td>
              <td className="p-2 text-xs">{e1.fixed_off_weekday !== null ? `ثابتة: ${WD[e1.fixed_off_weekday]}` : `${e1.off_days_per_week} يوم بالتناوب`}</td>
              <td className="p-2 text-xs font-bold">{e1.is_active ? <span className="text-emerald-700">شغال</span> : <span className="text-slate-500">موقوف</span>}</td>
              <td className="p-2 whitespace-nowrap">
                <button className="text-xs font-bold text-sky-700 hover:underline mx-1 cursor-pointer" onClick={() => setForm({ ...emptyEmp(), ...e1, start_time: String(e1.start_time).slice(0, 5), end_time: String(e1.end_time).slice(0, 5), hire_date: e1.hire_date || '', user: e1.user || '', salary: e1.salary ?? '', fixed_off_weekday: e1.fixed_off_weekday ?? '' })}>تعديل</button>
                {e1.is_active && <button className="text-xs font-bold text-rose-700 hover:underline mx-1 cursor-pointer" onClick={() => remove(e1)}><Trash2 size={12} className="inline" /></button>}
                {!e1.is_active && <button className="text-xs font-bold text-rose-700 hover:underline mx-1 cursor-pointer" onClick={() => removeForGood(e1)}><Trash2 size={12} className="inline" /> حذف نهائي</button>}
              </td>
            </tr>))}
            {!list.length && <tr><td colSpan="9" className="p-6 text-center text-slate-400">لسه مفيش موظفين</td></tr>}
          </tbody>
        </table>
      </div>
      {form && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setForm(null)}>
          <div className="bg-white rounded-xl p-4 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center"><h3 className="font-black">{form.id ? 'تعديل موظف' : 'موظف جديد'}</h3><button onClick={() => setForm(null)} className="cursor-pointer"><X size={18} /></button></div>
            <Box err={err} />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {F('name', 'الاسم *', <input className={`${input} w-full`} value={form.name} onChange={set('name')} />)}
              {F('job_title', 'الوظيفة', <input className={`${input} w-full`} value={form.job_title} placeholder="كاشير، فرّاز، عامل..." onChange={set('job_title')} />)}
              {F('phone', 'التليفون', <input className={`${input} w-full`} value={form.phone} onChange={set('phone')} />)}
              {F('hire_date', 'تاريخ التعيين', <input type="date" className={`${input} w-full`} value={form.hire_date} onChange={set('hire_date')} />)}
              {F('pay_type', 'نوع المرتب', <select className={`${input} w-full`} value={form.pay_type} onChange={set('pay_type')}>{Object.entries(PAY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
              {F('salary', form.pay_type === 'MONTHLY' ? 'المرتب في الشهر' : form.pay_type === 'WEEKLY' ? 'المرتب في الأسبوع' : 'اليومية', <input type="number" min="0" disabled={!salaryOpen} placeholder={salaryOpen ? '' : '🔒 مقفول: اضغط «إظهار المرتبات»'} className={`${input} w-full`} value={salaryOpen ? form.salary : ''} onChange={set('salary')} />)}
              {F('start_time', 'ميعاد الحضور', <input type="time" className={`${input} w-full`} value={form.start_time} onChange={set('start_time')} />)}
              {F('end_time', 'ميعاد الانصراف', <input type="time" className={`${input} w-full`} value={form.end_time} onChange={set('end_time')} />)}
              {F('off_days_per_week', 'أيام الإجازة في الأسبوع', <input type="number" min="0" max="6" className={`${input} w-full`} value={form.off_days_per_week} onChange={set('off_days_per_week')} />)}
              {F('fixed_off_weekday', 'يوم إجازة ثابت (اختياري)', <select className={`${input} w-full`} value={form.fixed_off_weekday} onChange={set('fixed_off_weekday')}><option value="">بالتناوب (من جدول الإجازات)</option>{WD.map((n, i) => <option key={i} value={i}>{n}</option>)}</select>)}
              {F('user', 'حساب الدخول (اختياري)', <select className={`${input} w-full`} value={form.user} onChange={set('user')}><option value="">من غير حساب</option>{users.map((u) => <option key={u.id} value={u.id}>{u.username}</option>)}</select>)}
              <label className="text-xs font-bold text-slate-600 flex items-center gap-2 mt-5"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> شغال</label>
            </div>
            {F('notes', 'ملاحظات', <textarea className="w-full border border-slate-300 rounded-lg p-2 text-sm" rows="2" value={form.notes} onChange={set('notes')} />)}
            <div className="flex gap-2 justify-end"><button className={btn('slate')} onClick={() => setForm(null)}>إلغاء</button><button className={btn()} disabled={busy} onClick={save}><Save size={14} /> حفظ</button></div>
          </div>
        </div>)}
    </div>
  );
}

// ---------------------------------------------------------------- report
function ReportTab() {
  const [f, setF] = useState({ from: monthStart(), to: today(), employee: '' });
  const [emps, setEmps] = useState([]); const [data, setData] = useState(null); const [err, setErr] = useState(''); const [open, setOpen] = useState(null);
  useEffect(() => { axiosClient.get('/staff/employees/').then((r) => setEmps(listOf(r.data))).catch(() => {}); run(); }, []);
  const run = async (x = f) => {
    const p = new URLSearchParams({ from: x.from, to: x.to }); if (x.employee) p.append('employee', x.employee);
    try { const r = await axiosClient.get(`/staff/report/?${p}`); setData(r.data); setErr(''); } catch (e) { setErr(errOf(e)); }
  };
  const cols = [['name', 'الموظف'], ['present', 'حضور'], ['absent', 'غياب'], ['leave_paid', 'إجازة بأجر'], ['leave_unpaid', 'من غير أجر'], ['off', 'إجازته'], ['holiday', 'عطلة'],
    ['worked_on_holiday', 'اشتغل في عطلة'], ['worked_on_off_day', 'اشتغل في إجازته'], ['late_days', 'أيام تأخير'], ['late_minutes', 'التأخير'], ['late_beyond_grace', 'بعد السماح'],
    ['early_minutes', 'خروج بدري'], ['overtime_minutes', 'إضافي'], ['worked_minutes', 'ساعات الشغل']];
  const isMin = (k) => k.endsWith('minutes') || k === 'late_beyond_grace';
  const report = () => ({ title: 'تقرير الحضور والانصراف', filename: 'attendance', filtersText: `${f.from} → ${f.to}`,
    columns: cols.map(([k, h]) => ({ key: k, header: h, width: k === 'name' ? 22 : 10 })),
    rows: (data?.rows || []).map((r) => Object.fromEntries(cols.map(([k]) => [k, isMin(k) ? hm(r[k]) : r[k]]))) });
  return (
    <div className="space-y-3">
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-end gap-2">
        <label className="text-xs font-bold">من<br /><input type="date" className={input} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label className="text-xs font-bold">إلى<br /><input type="date" className={input} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
        <label className="text-xs font-bold">الموظف<br /><select className={input} value={f.employee} onChange={(e) => setF({ ...f, employee: e.target.value })}><option value="">الكل</option>{emps.map((e1) => <option key={e1.id} value={e1.id}>{e1.name}</option>)}</select></label>
        <button className={btn()} onClick={() => run()}>عرض</button>
        <div className="flex-1" /><ExportButtons getReport={report} />
      </div>
      <Box err={err} />
      {data && <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{cols.map(([k, h]) => <th key={k} className="p-2 text-start whitespace-nowrap">{h}</th>)}<th className="p-2">أيام ماتسجلتش</th></tr></thead>
          <tbody>{data.rows.map((r) => (<React.Fragment key={r.employee_id}>
            <tr className="border-t border-slate-100">
              {cols.map(([k]) => <td key={k} className={`p-2 ${k === 'name' ? 'font-bold' : 'text-xs'}`}>{isMin(k) ? hm(r[k]) : r[k]}</td>)}
              <td className="p-2 text-xs">{r.missing_days.length ? <button className="font-black text-rose-600 hover:underline cursor-pointer" onClick={() => setOpen(open === r.employee_id ? null : r.employee_id)}>{r.missing_days.length} يوم</button> : <span className="text-emerald-600">✅</span>}</td>
            </tr>
            {open === r.employee_id && <tr><td colSpan={cols.length + 1} className="p-2 bg-rose-50 text-xs">{r.missing_days.join(' · ')}</td></tr>}
          </React.Fragment>))}</tbody>
        </table>
      </div>}
      <p className="text-[11px] text-slate-400">«بعد السماح» = التأخير ناقص مدة السماح ({data?.grace_minutes ?? '—'} دقيقة) في كل يوم. الأيام اللي ماتسجلتش لازم تتكمّل قبل حساب المرتب.</p>
    </div>
  );
}

// ---------------------------------------------------------------- employee account (phase 2)
const KINDS = [['ADVANCE', 'سلفة'], ['DEDUCTION', 'خصم / جزاء'], ['BONUS', 'مكافأة'], ['REPAYMENT', 'سداد نقدي']];
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KIND_COLOR = { ADVANCE: 'text-rose-700', GOODS: 'text-rose-700', DEDUCTION: 'text-amber-700', BONUS: 'text-emerald-700', REPAYMENT: 'text-sky-700', RECOVERY: 'text-sky-700' };
function AccountTab() {
  const [bal, setBal] = useState([]); const [trs, setTrs] = useState([]);
  const [emp, setEmp] = useState(''); const [st, setSt] = useState(null);
  const [f, setF] = useState({ from: '', to: '' });
  const blank = () => ({ kind: 'ADVANCE', amount: '', date: today(), reason: '', treasury_id: '', installment: '', manager_password: '' });
  const OLD_ADV = 'OLD_ADVANCE';  // an advance paid before the system: nothing leaves any treasury now
  const [form, setForm] = useState(blank());
  const [cancel, setCancel] = useState(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const loadBal = async () => { try { const r = await axiosClient.get('/staff-ledger/balances/'); setBal(r.data); } catch (e) { setErr(errOf(e)); } };
  const loadSt = async (id = emp, x = f) => {
    if (!id) { setSt(null); return; }
    const p = new URLSearchParams({ employee: id }); if (x.from) p.append('from', x.from); if (x.to) p.append('to', x.to);
    try { const r = await axiosClient.get(`/staff-ledger/entries/?${p}`); setSt(r.data); setErr(''); } catch (e) { setErr(errOf(e)); }
  };
  useEffect(() => { loadBal(); axiosClient.get('/treasuries/').then((r) => setTrs(listOf(r.data).filter((t) => t.is_active !== false))).catch(() => {}); }, []);
  useEffect(() => { loadSt(emp); }, [emp]);
  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };
  const needsTr = form.kind === 'ADVANCE' || form.kind === 'REPAYMENT';
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const r = await axiosClient.post('/staff-ledger/entries/', { ...form, employee_id: emp, old_advance: form.kind === 'ADVANCE' && form.treasury_id === OLD_ADV, treasury_id: needsTr && form.treasury_id !== OLD_ADV ? form.treasury_id : '', installment: form.kind === 'ADVANCE' ? form.installment : '' });
      setSt(r.data); setForm({ ...blank(), kind: form.kind, treasury_id: form.treasury_id }); flash(`اتسجلت ✅ ${r.data.number}`); loadBal();
      axiosClient.get('/treasuries/').then((x) => setTrs(listOf(x.data).filter((t) => t.is_active !== false))).catch(() => {});
    } catch (e) { setErr(errOf(e)); } finally { setBusy(false); }
  };
  const doCancel = async () => {
    setBusy(true); setErr('');
    try { const r = await axiosClient.post('/staff-ledger/cancel/', { id: cancel.id, reason: cancel.reason, manager_password: cancel.pwd }); setSt(r.data); setCancel(null); flash('اتلغت ✅'); loadBal(); }
    catch (e) { setErr(errOf(e)); } finally { setBusy(false); }
  };
  const report = () => ({ title: `كشف حساب ${st?.name || ''}`, filename: 'employee_statement', filtersText: [f.from, f.to].filter(Boolean).join(' → '),
    columns: [{ key: 'number', header: 'الرقم', width: 14 }, { key: 'date', header: 'التاريخ', width: 12 }, { key: 'kind', header: 'الحركة', width: 14 }, { key: 'reason', header: 'البيان', width: 26 },
      { key: 'amount', header: 'المبلغ', type: 'money' }, { key: 'balance', header: 'عليه', type: 'money' }],
    rows: (st?.rows || []).map((r) => ({ number: r.number, date: r.date, kind: r.kind_label + (r.cancelled ? ' (ملغية)' : ''), reason: r.reason || r.treasury, amount: Number(r.amount), balance: Number(r.balance) })) });
  const name = (id) => bal.find((b) => b.employee_id === id)?.name || '';
  return (
    <div className="space-y-3">
      <Box msg={msg} err={err} />
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{['الموظف', 'عليه (سلف وبضاعة)', 'خصومات مستنية المرتب', 'مكافآت مستنية المرتب', ''].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
          <tbody>{bal.map((b) => (
            <tr key={b.employee_id} className={`border-t border-slate-100 ${emp === b.employee_id ? 'bg-emerald-50' : ''} ${b.is_active ? '' : 'opacity-60'}`}>
              <td className="p-2 font-bold">{b.name}<div className="text-[11px] text-slate-400 font-normal">{b.job_title}{b.is_active ? '' : ' · موقوف'}</div></td>
              <td className="p-2 font-bold text-rose-700">{money(b.owed)}</td>
              <td className="p-2 text-amber-700">{money(b.pending_deductions)}</td>
              <td className="p-2 text-emerald-700">{money(b.pending_bonuses)}</td>
              <td className="p-2"><button className="text-xs font-bold text-sky-700 hover:underline cursor-pointer" onClick={() => { setEmp(b.employee_id); setForm(blank()); }}>كشف الحساب</button></td>
            </tr>))}
            {!bal.length && <tr><td colSpan="5" className="p-6 text-center text-slate-400">لسه مفيش موظفين</td></tr>}
          </tbody>
        </table>
      </div>
      {emp && st && <>
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="flex flex-wrap justify-between gap-2 items-center">
            <h3 className="font-black">حركة جديدة: {name(emp)}</h3>
            <div className="flex gap-1.5">{KINDS.map(([k, l]) => <button key={k} onClick={() => setForm({ ...form, kind: k })} className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${form.kind === k ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{l}</button>)}</div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label className="text-xs font-bold space-y-1 block">المبلغ<input type="number" min="0" className={`${input} w-full`} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            <label className="text-xs font-bold space-y-1 block">التاريخ<input type="date" max={today()} className={`${input} w-full`} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            {needsTr && <label className="text-xs font-bold space-y-1 block">{form.kind === 'ADVANCE' ? 'اتصرفت من خزنة' : 'دخلت خزنة'}<select className={`${input} w-full`} value={form.treasury_id} onChange={(e) => setForm({ ...form, treasury_id: e.target.value })}><option value="">اختار...</option>{form.kind === 'ADVANCE' && <option value={OLD_ADV}>سلفة قديمة (اتصرفت قبل البرنامج) - من غير خزنة</option>}{trs.map((t) => <option key={t.id} value={t.id}>{t.name} (رصيدها {money(t.current_balance)})</option>)}</select></label>}
            {form.kind === 'ADVANCE' && <label className="text-xs font-bold space-y-1 block">القسط في كل مرتب (اختياري)<input type="number" min="0" className={`${input} w-full`} value={form.installment} placeholder="فاضي = تتخصم كلها" onChange={(e) => setForm({ ...form, installment: e.target.value })} /></label>}
            <label className="text-xs font-bold space-y-1 block md:col-span-2">{form.kind === 'DEDUCTION' || form.kind === 'BONUS' ? 'السبب *' : 'ملاحظة'}<input className={`${input} w-full`} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
            {form.kind !== 'REPAYMENT' && <label className="text-xs font-bold space-y-1 block">باسورد المدير<input type="password" className={`${input} w-full`} value={form.manager_password} placeholder="لو انت مش مدير" onChange={(e) => setForm({ ...form, manager_password: e.target.value })} /></label>}
          </div>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <p className="text-[11px] text-slate-400">{form.kind === 'ADVANCE' ? (form.treasury_id === OLD_ADV ? 'سلفة قديمة: مفيش فلوس هتطلع من أي خزنة أو درج دلوقتي، بتتسجل على الموظف بس وبتتخصم من المرتب.' : 'السلفة بتطلع من الخزنة فعلاً، وبتتخصم من المرتب بالقسط.') : form.kind === 'REPAYMENT' ? 'الموظف رجّع فلوس: بتدخل الخزنة وبتقلل اللي عليه.' : 'بتتحسب في المرتب الجاي.'}</p>
            <button className={btn()} disabled={busy || !form.amount} onClick={submit}><Save size={14} /> {busy ? 'جاري الحفظ...' : 'تسجيل'}</button>
          </div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-end gap-2">
          <span className="font-black text-sm">كشف حساب {st.name}</span>
          <label className="text-xs font-bold">من<br /><input type="date" className={input} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
          <label className="text-xs font-bold">إلى<br /><input type="date" className={input} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
          <button className={btn('slate')} onClick={() => loadSt(emp, f)}>عرض</button>
          <div className="flex-1" />
          <span className="text-xs font-bold">عليه: <b className="text-rose-700">{money(st.owed)}</b> · خصومات: <b className="text-amber-700">{money(st.pending_deductions)}</b> · مكافآت: <b className="text-emerald-700">{money(st.pending_bonuses)}</b></span>
          <ExportButtons getReport={report} />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500"><tr>{['الرقم', 'التاريخ', 'الحركة', 'البيان', 'المبلغ', 'عليه بعدها', 'بواسطة', ''].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
            <tbody>
              {Number(st.opening) !== 0 && <tr className="border-t border-slate-100 bg-slate-50"><td className="p-2 text-xs" colSpan="5">رصيد أول المدة</td><td className="p-2 font-bold">{money(st.opening)}</td><td colSpan="2" /></tr>}
              {st.rows.map((r) => (
                <tr key={r.id} className={`border-t border-slate-100 ${r.cancelled ? 'line-through opacity-50' : ''}`}>
                  <td className="p-2 text-xs font-mono">{r.number}</td><td className="p-2 text-xs">{r.date}</td>
                  <td className={`p-2 font-bold text-xs ${KIND_COLOR[r.kind] || ''}`}>{r.kind_label}{r.settled ? ' ✓' : ''}</td>
                  <td className="p-2 text-xs">{r.reason}{r.treasury && <span className="text-slate-400"> · {r.treasury}</span>}{r.installment && <span className="text-slate-400"> · قسط {money(r.installment)}</span>}{r.cancelled && <div className="text-rose-600 no-underline">ملغية: {r.cancel_reason}</div>}</td>
                  <td className="p-2 font-bold">{money(r.amount)}</td><td className="p-2">{money(r.balance)}</td>
                  <td className="p-2 text-[11px] text-slate-500">{r.by}{r.approved_by && r.approved_by !== r.by ? ` / وافق ${r.approved_by}` : ''}</td>
                  <td className="p-2">{!r.cancelled && !r.settled && ['ADVANCE', 'DEDUCTION', 'BONUS', 'REPAYMENT'].includes(r.kind) && <button className="text-xs font-bold text-rose-700 hover:underline cursor-pointer" onClick={() => setCancel({ id: r.id, number: r.number, reason: '', pwd: '' })}>إلغاء</button>}</td>
                </tr>))}
              {!st.rows.length && <tr><td colSpan="8" className="p-6 text-center text-slate-400">مفيش حركات</td></tr>}
            </tbody>
          </table>
        </div>
      </>}
      {cancel && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setCancel(null)}>
          <div className="bg-white rounded-xl p-4 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black">إلغاء {cancel.number}</h3>
            <Box err={err} />
            <input className={`${input} w-full`} placeholder="سبب الإلغاء *" value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} />
            <input type="password" className={`${input} w-full`} placeholder="باسورد المدير (لو انت مش مدير)" value={cancel.pwd} onChange={(e) => setCancel({ ...cancel, pwd: e.target.value })} />
            <p className="text-[11px] text-slate-400">السلفة الملغية فلوسها بترجع الخزنة، والسداد الملغي بيطلع من الخزنة.</p>
            <div className="flex gap-2 justify-end"><button className={btn('slate')} onClick={() => setCancel(null)}>رجوع</button><button className={btn()} disabled={busy || !cancel.reason.trim()} onClick={doCancel}>تأكيد الإلغاء</button></div>
          </div>
        </div>)}
    </div>
  );
}

// ---------------------------------------------------------------- payroll (phase 3)
const ST_COLOR = { DRAFT: 'bg-amber-100 text-amber-800', APPROVED: 'bg-sky-100 text-sky-800', PAID: 'bg-emerald-100 text-emerald-800' };
const DED = [['absence_deduction', 'الغياب'], ['unpaid_leave_deduction', 'إجازة من غير أجر'], ['unpaid_holiday_deduction', 'عطلة من غير أجر'], ['late_deduction', 'التأخير'],
  ['early_deduction', 'الخروج بدري'], ['penalties', 'الخصومات والجزاءات'], ['recovered', 'السلف والبضاعة']];
const ADD = [['overtime_amount', 'الإضافي'], ['holiday_extra', 'الشغل في العطلات'], ['off_day_extra', 'الشغل في أيام الإجازة'], ['bonuses', 'المكافآت']];
const EDIT_FIELDS = [['absence_deduction', 'خصم الغياب'], ['unpaid_leave_deduction', 'إجازة من غير أجر'], ['unpaid_holiday_deduction', 'عطلة من غير أجر'], ['late_deduction', 'خصم التأخير'],
  ['early_deduction', 'خصم الخروج بدري'], ['overtime_amount', 'الإضافي'], ['holiday_extra', 'الشغل في العطلات'], ['off_day_extra', 'الشغل في أيام الإجازة'], ['bonuses', 'المكافآت'], ['penalties', 'الخصومات'], ['recovery_due', 'السلف والبضاعة المطلوب خصمها']];
const DAYS_L = { PRESENT: 'حضور', ABSENT: 'غياب', LEAVE_PAID: 'إجازة بأجر', LEAVE_UNPAID: 'من غير أجر', OFF: 'إجازته', HOLIDAY: 'عطلة', worked_on_holiday: 'اشتغل في عطلة', worked_on_off_day: 'اشتغل في إجازته' };
function suggestPeriod(cycle, settings) {
  const t = new Date();
  if (cycle === 'MONTHLY') { const e = new Date(t.getFullYear(), t.getMonth(), 0); return { from: iso(new Date(e.getFullYear(), e.getMonth(), 1)), to: iso(e) }; }
  const ws = Number(settings?.week_start ?? 5); const thisStart = weekStartOf(today(), ws); return { from: addDays(thisStart, -7), to: addDays(thisStart, -1) };
}
function PayrollTab({ settings, salaryOpen, askUnlock, onLocked }) {
  const [list, setList] = useState([]); const [run, setRun] = useState(null); const [trs, setTrs] = useState([]);
  const [nf, setNf] = useState({ cycle: 'MONTHLY', ...suggestPeriod('MONTHLY', settings), notes: '' });
  const [edit, setEdit] = useState(null); const [payBox, setPayBox] = useState(null); const [pwd, setPwd] = useState('');
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const lockedErr = (e) => { if (e.response?.data?.salary_locked) { onLocked(); return true; } return false; };
  const loadList = async () => { if (!salaryOpen) return; try { const r = await axiosClient.get('/staff-payroll/'); setList(r.data); } catch (e) { if (!lockedErr(e)) setErr(errOf(e)); } };
  const open = async (id) => { try { const r = await axiosClient.get(`/staff-payroll/${id}/`); setRun(r.data); setErr(''); } catch (e) { if (!lockedErr(e)) setErr(errOf(e)); } };
  useEffect(() => { loadList(); axiosClient.get('/treasuries/').then((r) => setTrs(listOf(r.data).filter((t) => t.is_active !== false))).catch(() => {}); }, []);
  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };
  const call = async (fn, okMsg) => { setBusy(true); setErr(''); try { const r = await fn(); if (r?.data?.id) setRun(r.data); if (okMsg) flash(okMsg); loadList(); return r; } catch (e) { if (!lockedErr(e)) setErr(errOf(e)); return null; } finally { setBusy(false); } };
  const create = () => call(() => axiosClient.post('/staff-payroll/', nf), 'اتحسب المسير ✅ راجعه قبل الاعتماد');
  const approve = () => { if (!window.confirm('بعد الاعتماد: أيام الحضور بتتقفل، والخصومات والمكافآت بتتحسب، والسلف بتتخصم، والقيد بيتعمل. متأكد؟')) return; call(() => axiosClient.post(`/staff-payroll/${run.id}/approve/`, { manager_password: pwd }), 'اتعمد ✅'); };
  const cancelRun = async () => {  // PAYROLL_CANCEL
    const paid = run.lines.filter((l) => l.paid);
    const msg = `إلغاء المسير ${run.number} نهائي؟\n\n- الخصومات والمكافآت هترجع تستنى المسير الجاي\n- السلف والبضاعة اللي اتخصمت هترجع على الموظفين\n- أيام الحضور هتتفتح للتعديل\n- القيد هيتعمله قيد عكسي`
      + (paid.length ? `\n- المرتبات اللي اتصرفت (${paid.length} موظف) هترجع للخزنة اللي اتصرفت منها` : '');
    if (!window.confirm(msg)) return;
    const reason = window.prompt('سبب الإلغاء:'); if (!reason || !reason.trim()) return;
    const r = await call(() => axiosClient.post(`/staff-payroll/${run.id}/cancel/`, { reason, manager_password: pwd }), `المسير ${run.number} اتلغى ✅`);
    if (r) setRun(null);
  };
  const removeDraft = async () => { if (!window.confirm('تلغي المسودة دي؟')) return; const r = await call(() => axiosClient.delete(`/staff-payroll/${run.id}/`), 'المسودة اتلغت'); if (r) setRun(null); };
  const pay = async () => { const r = await call(() => axiosClient.post(`/staff-payroll/${run.id}/pay/`, { treasury_id: payBox.treasury_id, line_ids: payBox.ids, manager_password: pwd }), null); if (r) { flash(`اتصرف ${money(r.data.paid_now)} ✅`); setPayBox(null); } };
  const saveEdit = async () => { const r = await call(() => axiosClient.post(`/staff-payroll/${run.id}/edit-line/`, { line_id: edit.line.id, changes: edit.changes, note: edit.note }), 'اتعدل ✅'); if (r) setEdit(null); };
  const report = () => ({ title: `مسير مرتبات ${run.number} (${run.period_start} → ${run.period_end})`, filename: `payroll_${run.number}`,
    columns: [{ key: 'name', header: 'الموظف', width: 20 }, { key: 'base', header: 'الأساسي', type: 'money' }, { key: 'add', header: 'إضافي ومكافآت', type: 'money' }, { key: 'att', header: 'خصم الحضور', type: 'money' },
      { key: 'pen', header: 'جزاءات', type: 'money' }, { key: 'rec', header: 'سلف وبضاعة', type: 'money' }, { key: 'net', header: 'الصافي', type: 'money' }, { key: 'paid', header: 'اتصرف', width: 10 }],
    rows: run.lines.map((l) => ({ name: l.name, base: Number(l.base), add: Number(l.overtime_amount) + Number(l.holiday_extra) + Number(l.off_day_extra) + Number(l.bonuses),
      att: Number(l.absence_deduction) + Number(l.unpaid_leave_deduction) + Number(l.unpaid_holiday_deduction) + Number(l.late_deduction) + Number(l.early_deduction),
      pen: Number(l.penalties), rec: Number(l.recovered), net: Number(l.net), paid: l.paid ? 'أيوه' : 'لأ' })), totals: { net: Number(run.totals.net) } });
  const printSlips = async (lines) => {  // PAYSLIP: a full itemized salary slip that fits the receipt paper
    const w = window.open('', '_blank'); if (!w) return;
    let co = {}; try { co = (await getCompanyInfo()) || {}; } catch (e) { co = {}; }
    const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const N = (v) => Number(v || 0);
    const row = (k, v, cls = '') => `<tr class="${cls}"><td>${k}</td><td class="a">${money(v)}</td></tr>`;
    const sub = (t) => `<div class="sub">${t}</div>`;
    const dd = (iso) => (iso ? iso.split('-').reverse().slice(0, 2).join('/') : '');
    const slips = lines.map((l) => {
      const sl = l.slip || { bonuses: [], deductions: [], owed: [], owed_after: '0' };
      const adj = N(l.manual_adjust);
      const plus = [['الأساسي', l.base], ['الإضافي', l.overtime_amount], ['الشغل في العطلات', l.holiday_extra], ['الشغل في أيام الإجازة', l.off_day_extra]].filter(([, v], i) => i === 0 || N(v));
      const bon = sl.bonuses.length ? sl.bonuses.map((e) => row(`مكافأة ${dd(e.date)}${e.reason ? ' - ' + esc(e.reason) : ''}`, e.amount)).join('') : (N(l.bonuses) ? row('المكافآت', l.bonuses) : '');
      const gross = plus.reduce((a, [, v]) => a + N(v), 0) + N(l.bonuses) + (adj > 0 ? adj : 0);
      const att = [['الغياب', l.absence_deduction], ['إجازة من غير أجر', l.unpaid_leave_deduction], ['عطلة من غير أجر', l.unpaid_holiday_deduction], ['التأخير', l.late_deduction], ['الخروج بدري', l.early_deduction]].filter(([, v]) => N(v));
      const pen = sl.deductions.length ? sl.deductions.map((e) => row(`خصم ${dd(e.date)}${e.reason ? ' - ' + esc(e.reason) : ''}`, e.amount)).join('') : (N(l.penalties) ? row('الخصومات والجزاءات', l.penalties) : '');
      const taken = sl.owed.filter((e) => N(e.taken));
      const adv = taken.filter((e) => e.kind !== 'GOODS');
      const goods = taken.filter((e) => e.kind === 'GOODS');
      const owedRow = (e) => row(`${e.kind === 'ADVANCE' ? 'سلفة' : esc(e.kind_label)} ${dd(e.date)}${e.reason ? ' - ' + esc(e.reason) : ''}${N(e.left) ? ` <small>(باقي ${money(e.left)})</small>` : ''}`, e.taken);
      const rec = (adv.length || goods.length) ? adv.map(owedRow).join('') + goods.map(owedRow).join('') : (N(l.recovered) ? row('السلف والبضاعة', l.recovered) : '');
      const totalDed = att.reduce((a, [, v]) => a + N(v), 0) + N(l.penalties) + N(l.recovered) + (adj < 0 ? -adj : 0);
      const days = Object.entries(l.days || {}).filter(([k, v]) => DAYS_L[k] && v).map(([k, v]) => `${DAYS_L[k]}: ${v}`).join(' · ');
      return `<div class="slip">
        <div class="c b big">${esc(co.name || '')}</div><div class="c b">قسيمة مرتب</div><hr>
        <div><b>${esc(l.name)}</b>${l.job_title ? ' · ' + esc(l.job_title) : ''}</div>
        <div>${esc(run.number)} · من ${dd(run.period_start)} لـ ${dd(run.period_end)}</div>
        ${days ? `<div class="m">${days}</div>` : ''}<hr>
        ${sub('المستحقات')}<table>${plus.map(([k, v]) => row(k, v)).join('')}${bon}${adj > 0 ? row('تسوية' + (l.manual_note ? ' - ' + esc(l.manual_note) : ''), adj) : ''}${row('إجمالي المستحق', gross, 't')}</table>
        ${totalDed ? `${sub('الخصومات')}<table>${att.map(([k, v]) => row(k, v)).join('')}${pen}${rec}${adj < 0 ? row('تسوية' + (l.manual_note ? ' - ' + esc(l.manual_note) : ''), -adj) : ''}${row('إجمالي الخصومات', totalDed, 't')}</table>` : ''}
        <table>${row('صافي المرتب', l.net, 'net')}</table>
        ${N(l.shortfall) ? `<table>${row('عجز مرحّل للمرتب الجاي', l.shortfall)}</table>` : ''}
        ${N(sl.owed_after) ? `<table>${row('الباقي عليه بعد المرتب', sl.owed_after)}</table>` : ''}
        <div class="m">${l.paid ? `اتصرف${l.paid_treasury ? ' من ' + esc(l.paid_treasury) : ''}${l.paid_at ? ' يوم ' + dd(l.paid_at.slice(0, 10)) : ''}` : (run.status === 'DRAFT' ? 'مسودة - لسه مش معتمد' : 'لسه ماتصرفش')}</div>
        <div class="sig">توقيع الموظف: ____________</div></div>`;
    }).join('');
    const paper = co.paperMm || 80; const body = Math.min((co.bodyMm || 74) - 8, 66);
    w.document.write(`<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>${esc(run.number)}</title><style>@page{size:${paper}mm auto;margin:2mm}
      body{font-family:Tahoma,Arial,sans-serif;margin:0;color:#000}.slip{width:${body}mm;max-width:66mm;margin:0 0 6mm auto;padding:0 1mm;box-sizing:border-box;font-size:11.5px;line-height:1.5;page-break-after:always}
      .c{text-align:center}.b{font-weight:bold}.big{font-size:15px}.m{font-size:10.5px;margin:2px 0}hr{border:0;border-top:1px dashed #000;margin:4px 0}
      .sub{font-weight:bold;margin-top:6px;border-bottom:1px solid #000}table{width:100%;border-collapse:collapse;table-layout:fixed}td{padding:2px 0;vertical-align:top;overflow-wrap:anywhere}
      td.a{width:24mm;text-align:left;white-space:nowrap}tr.t td{font-weight:bold;border-top:1px solid #000}tr.net td{font-weight:bold;font-size:14px;border-top:2px solid #000;border-bottom:2px solid #000;padding:4px 0}
      small{font-size:9.5px}.sig{margin-top:16px}</style></head><body>${slips}<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
    w.document.close();
  };
  if (!salaryOpen) return (
    <div className="bg-white p-10 rounded-xl border border-slate-200 text-center space-y-3">
      <div className="text-5xl">🔒</div>
      <div className="font-black text-lg">المرتبات مقفولة</div>
      <p className="text-sm text-slate-500">علشان تظهر، اكتب باسورد مدير. بتفضل ظاهرة 15 دقيقة، أو لحد ما تدوس «قفل» أو تخرج من الشاشة.</p>
      <button className={btn()} onClick={askUnlock}>🔓 إظهار المرتبات</button>
    </div>
  );
  if (!run) return (
    <div className="space-y-3">
      <Box msg={msg} err={err} />
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h3 className="font-black text-sm">مسير جديد</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-bold">النوع<br /><select className={input} value={nf.cycle} onChange={(e) => setNf({ ...nf, cycle: e.target.value, ...suggestPeriod(e.target.value, settings) })}><option value="MONTHLY">شهري</option><option value="WEEKLY">أسبوعي (الأسبوعي واليومية)</option></select></label>
          <label className="text-xs font-bold">من<br /><input type="date" className={input} value={nf.from} onChange={(e) => setNf({ ...nf, from: e.target.value })} /></label>
          <label className="text-xs font-bold">إلى<br /><input type="date" max={today()} className={input} value={nf.to} onChange={(e) => setNf({ ...nf, to: e.target.value })} /></label>
          <label className="text-xs font-bold flex-1 min-w-40">ملاحظة<br /><input className={`${input} w-full`} value={nf.notes} onChange={(e) => setNf({ ...nf, notes: e.target.value })} /></label>
          <button className={btn()} disabled={busy} onClick={create}>{busy ? 'جاري الحساب...' : 'احسب المسير'}</button>
        </div>
        <p className="text-[11px] text-slate-400">البرنامج بيحسب كل موظف من النوع ده من حضوره وحسابه. لو فيه أيام ماتسجلتش هيقولك عليها الأول.</p>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{['الرقم', 'النوع', 'الفترة', 'الموظفين', 'الصافي', 'الحالة', ''].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.id} className="border-t border-slate-100">
              <td className="p-2 font-mono text-xs">{r.number}</td><td className="p-2 text-xs">{r.cycle_label}</td><td className="p-2 text-xs">{r.period_start} ← {r.period_end}</td>
              <td className="p-2">{r.employees}</td><td className="p-2 font-bold">{money(r.net)}</td>
              <td className="p-2"><span className={`px-2 py-0.5 rounded text-[11px] font-black ${ST_COLOR[r.status]}`}>{r.status_label}</span></td>
              <td className="p-2"><button className="text-xs font-bold text-sky-700 hover:underline cursor-pointer" onClick={() => open(r.id)}>فتح</button></td>
            </tr>))}
            {!list.length && <tr><td colSpan="7" className="p-6 text-center text-slate-400">لسه مفيش مسيرات</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
  const draft = run.status === 'DRAFT';
  const unpaid = run.lines.filter((l) => !l.paid && Number(l.net) > 0);
  return (
    <div className="space-y-3">
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-2">
        <button className={btn('slate')} onClick={() => { setRun(null); loadList(); }}><ChevronRight size={14} /> المسيرات</button>
        <span className="font-black">{run.number}</span><span className="text-xs text-slate-500">{run.cycle_label} · {run.period_start} ← {run.period_end}</span>
        <span className={`px-2 py-0.5 rounded text-[11px] font-black ${ST_COLOR[run.status]}`}>{run.status_label}</span>
        <div className="flex-1" />
        <ExportButtons getReport={report} />
        <button className={btn('slate')} onClick={() => printSlips(run.lines)}>🖨️ القسايم</button>
      </div>
      <Box msg={msg} err={err} />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {[['الأساسي', run.totals.base], ['المكافآت', run.totals.bonuses], ['الخصومات', run.totals.penalties], ['السلف والبضاعة', run.totals.recovered], ['الصافي', run.totals.net]].map(([l, v]) => (
          <div key={l} className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-[11px] text-slate-500 font-bold">{l}</div><div className="font-black text-lg">{money(v)}</div></div>))}
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr>{['الموظف', 'الأيام', 'الأساسي', '+ إضافي ومكافآت', '− خصم الحضور', '− جزاءات', '− سلف وبضاعة', 'الصافي', ''].map((h) => <th key={h} className="p-2 text-start whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{run.lines.map((l) => {
            const att = ['absence_deduction', 'unpaid_leave_deduction', 'unpaid_holiday_deduction', 'late_deduction', 'early_deduction'].reduce((a, k) => a + Number(l[k]), 0);
            return (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="p-2 font-bold">{l.name}<div className="text-[11px] text-slate-400 font-normal">{PAY[l.pay_type]} · {money(l.salary)}{l.manual_note ? ` · ✏️ ${l.manual_note}` : ''}</div></td>
                <td className="p-2 text-[11px] text-slate-500">{Object.entries(l.days || {}).filter(([k, v]) => DAYS_L[k] && v).map(([k, v]) => `${DAYS_L[k]} ${v}`).join(' · ')}</td>
                <td className="p-2">{money(l.base)}</td>
                <td className="p-2 text-emerald-700">{money(Number(l.overtime_amount) + Number(l.holiday_extra) + Number(l.off_day_extra) + Number(l.bonuses) + Math.max(0, Number(l.manual_adjust)))}</td>
                <td className="p-2 text-rose-700">{money(att - Math.min(0, Number(l.manual_adjust)))}</td>
                <td className="p-2 text-rose-700">{money(l.penalties)}</td>
                <td className="p-2 text-rose-700">{money(l.recovered)}{Number(l.recovery_due) > Number(l.recovered) && <div className="text-[10px] text-slate-400">المطلوب {money(l.recovery_due)}</div>}</td>
                <td className="p-2 font-black">{money(l.net)}{Number(l.shortfall) > 0 && <div className="text-[10px] text-rose-600">عجز مرحّل {money(l.shortfall)}</div>}</td>
                <td className="p-2 whitespace-nowrap">
                  {draft && <button className="text-xs font-bold text-sky-700 hover:underline mx-1 cursor-pointer" onClick={() => setEdit({ line: l, changes: {}, note: l.manual_note })}>تعديل</button>}
                  <button className="text-xs font-bold text-slate-600 hover:underline mx-1 cursor-pointer" onClick={() => printSlips([l])}>قسيمة</button>
                  {!draft && (l.paid ? <span className="text-[11px] text-emerald-700 font-bold">اتصرف</span> : Number(l.net) > 0 && <button className="text-xs font-bold text-emerald-700 hover:underline mx-1 cursor-pointer" onClick={() => setPayBox({ ids: [l.id], treasury_id: '', total: l.net })}>صرف</button>)}
                </td>
              </tr>);
          })}</tbody>
        </table>
      </div>
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-2">
        <input type="password" className={input} placeholder="باسورد المدير (لو انت مش مدير)" value={pwd} onChange={(e) => setPwd(e.target.value)} />
        {draft && <>
          <button className={btn('slate')} disabled={busy} onClick={() => call(() => axiosClient.post(`/staff-payroll/${run.id}/recalc/`), 'اتحسب تاني ✅')}>إعادة حساب</button>
          <button className={btn()} disabled={busy} onClick={approve}>اعتماد المسير</button>
          <button className="h-9 px-3 rounded-lg text-xs font-black text-rose-700 border border-rose-200 bg-rose-50 cursor-pointer" disabled={busy} onClick={removeDraft}>إلغاء المسودة</button>
        </>}
        {!draft && unpaid.length > 0 && <button className={btn()} onClick={() => setPayBox({ ids: null, treasury_id: '', total: run.unpaid })}>صرف الكل ({money(run.unpaid)})</button>}
        {!draft && <button className="h-9 px-3 rounded-lg text-xs font-black text-rose-700 border border-rose-200 bg-rose-50 cursor-pointer" disabled={busy} onClick={cancelRun}>إلغاء المسير</button>}
        <span className="text-[11px] text-slate-400">{draft ? 'المسودة بتتعدل وتتحسب تاني براحتك. الاعتماد بيقفل الأيام ويعمل القيد.' : run.approved_by ? `اتعمد بواسطة ${run.approved_by}` : ''}</span>
      </div>
      {edit && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setEdit(null)}>
          <div className="bg-white rounded-xl p-4 w-full max-w-xl max-h-[90vh] overflow-y-auto space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between"><h3 className="font-black">تعديل مرتب {edit.line.name}</h3><button className="cursor-pointer" onClick={() => setEdit(null)}><X size={18} /></button></div>
            <Box err={err} />
            <p className="text-[11px] text-slate-500">سيب الخانة فاضية علشان ترجع للرقم المحسوب. الرقم الحالي مكتوب جوه الخانة.</p>
            <div className="grid grid-cols-2 gap-2">
              {EDIT_FIELDS.map(([k, l]) => <label key={k} className="text-xs font-bold space-y-1 block">{l}{edit.line.overrides?.[k] !== undefined && <span className="text-amber-600"> (متعدّل)</span>}
                <input type="number" min="0" className={`${input} w-full`} placeholder={edit.line[k]} value={edit.changes[k] ?? (edit.line.overrides?.[k] ?? '')} onChange={(e) => setEdit({ ...edit, changes: { ...edit.changes, [k]: e.target.value } })} /></label>)}
              <label className="text-xs font-bold space-y-1 block">تسوية (+ أو −)<input type="number" className={`${input} w-full`} value={edit.changes.manual_adjust ?? edit.line.manual_adjust} onChange={(e) => setEdit({ ...edit, changes: { ...edit.changes, manual_adjust: e.target.value } })} /></label>
            </div>
            <label className="text-xs font-bold space-y-1 block">سبب التعديل *<input className={`${input} w-full`} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></label>
            <div className="flex gap-2 justify-end"><button className={btn('slate')} onClick={() => setEdit(null)}>رجوع</button><button className={btn()} disabled={busy} onClick={saveEdit}>حفظ</button></div>
          </div>
        </div>)}
      {payBox && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setPayBox(null)}>
          <div className="bg-white rounded-xl p-4 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black">صرف {money(payBox.total)}</h3>
            <Box err={err} />
            <select className={`${input} w-full`} value={payBox.treasury_id} onChange={(e) => setPayBox({ ...payBox, treasury_id: e.target.value })}><option value="">من خزنة...</option>{trs.map((t) => <option key={t.id} value={t.id}>{t.name} (رصيدها {money(t.current_balance)})</option>)}</select>
            <div className="flex gap-2 justify-end"><button className={btn('slate')} onClick={() => setPayBox(null)}>رجوع</button><button className={btn()} disabled={busy || !payBox.treasury_id} onClick={pay}>تأكيد الصرف</button></div>
          </div>
        </div>)}
    </div>
  );
}

// ---------------------------------------------------------------- settings + holidays
function SettingsTab({ settings, canEdit, reload }) {
  const [s, setS] = useState(settings); const [hol, setHol] = useState([]); const [nh, setNh] = useState({ date: '', name: '' });
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => setS(settings), [settings]);
  const loadHol = async () => { try { const r = await axiosClient.get('/staff/holidays/'); setHol(listOf(r.data)); } catch (e) { setErr(errOf(e)); } };
  useEffect(() => { loadHol(); }, []);
  if (!s) return null;
  const save = async () => {
    setErr('');
    try { await axiosClient.put('/staff/settings/', { settings: s }); setMsg('اتحفظت ✅'); setTimeout(() => setMsg(''), 3000); reload(); } catch (e) { setErr(errOf(e)); }
  };
  const addHol = async () => { try { await axiosClient.post('/staff/holidays/', nh); setNh({ date: '', name: '' }); loadHol(); } catch (e) { setErr(errOf(e)); } };
  const delHol = async (h) => { if (!window.confirm(`تشيل عطلة ${h.name}؟`)) return; try { await axiosClient.delete(`/staff/holidays/${h.id}/`); loadHol(); } catch (e) { setErr(errOf(e)); } };
  const sel = (k, opts) => <select disabled={!canEdit} className={`${input} w-full`} value={String(s[k])} onChange={(e) => { const v = e.target.value; setS({ ...s, [k]: v === 'true' ? true : v === 'false' ? false : v }); }}>{opts.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}</select>;
  const numIn = (k) => <input disabled={!canEdit} type="number" min="0" className={`${input} w-full`} value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} />;
  const row = (label, el, hint) => <label className="block text-xs font-bold text-slate-600 space-y-1">{label}{el}{hint && <span className="block text-[11px] font-normal text-slate-400">{hint}</span>}</label>;
  const tiers = s.late_tiers || [];
  return (
    <div className="space-y-3">
      {!canEdit && <div className="bg-slate-50 border border-slate-200 p-2 rounded-lg text-xs font-bold text-slate-600">الإعدادات دي صاحب الشركة بس اللي يقدر يغيّرها.</div>}
      <Box msg={msg} err={err} />
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4">
        <h3 className="font-black text-sm">التأخير والخروج بدري</h3>
        <div className="grid md:grid-cols-3 gap-3">
          {row('طريقة خصم التأخير', sel('late_mode', [['PER_MINUTE', 'بالدقيقة بعد السماح'], ['TIERS', 'شرايح'], ['NONE', 'من غير خصم تلقائي']]))}
          {row('مدة السماح (دقايق)', numIn('grace_minutes'))}
          {row('الخروج بدري', sel('early_leave_mode', [['SAME_AS_LATE', 'يتخصم زي التأخير'], ['NONE', 'من غير خصم']]))}
        </div>
        {s.late_mode === 'TIERS' && <div className="space-y-2">
          <div className="text-xs font-bold text-slate-600">الشرايح</div>
          {tiers.map((t, i) => <div key={i} className="flex gap-2 items-center text-xs">
            لحد <input disabled={!canEdit} type="number" className={`${input} w-24`} value={t.up_to} onChange={(e) => setS({ ...s, late_tiers: tiers.map((x, j) => (j === i ? { ...x, up_to: e.target.value } : x)) })} /> دقيقة ← يتخصم
            <input disabled={!canEdit} type="number" step="0.05" className={`${input} w-24`} value={t.day_fraction} onChange={(e) => setS({ ...s, late_tiers: tiers.map((x, j) => (j === i ? { ...x, day_fraction: e.target.value } : x)) })} /> من اليوم
            {canEdit && <button className="text-rose-600 cursor-pointer" onClick={() => setS({ ...s, late_tiers: tiers.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>}
          </div>)}
          {canEdit && <button className="text-xs font-bold text-sky-700 cursor-pointer" onClick={() => setS({ ...s, late_tiers: [...tiers, { up_to: 60, day_fraction: '0.25' }] })}>+ شريحة</button>}
          <div className="text-[11px] text-slate-400">مثال: لحد 60 ← 0.25 (ربع يوم)، لحد 120 ← 0.5 (نص يوم).</div>
        </div>}
        <h3 className="font-black text-sm pt-2">الإضافي والغياب</h3>
        <div className="grid md:grid-cols-3 gap-3">
          {row('الإضافي', sel('overtime_mode', [['OFF', 'مايتحسبش'], ['AUTO', 'تلقائي من المواعيد'], ['MANUAL', 'يدوي (بيتكتب بالدقايق)']]))}
          {row('معامل الإضافي', numIn('overtime_multiplier'), '1 = زي الساعة العادية، 1.5 = ساعة ونص')}
          {row('أقل مدة إضافي تتحسب (دقايق)', numIn('overtime_min_minutes'))}
          {row('خصم يوم الغياب', numIn('absence_multiplier'), '1 = يوم، 2 = يومين')}
          {row('أجر اليوم للشهري', sel('month_days_basis', [['THIRTY', 'المرتب ÷ 30'], ['WORKING_DAYS', 'المرتب ÷ أيام الشغل الفعلية']]))}
        </div>
        <h3 className="font-black text-sm pt-2">الأسبوع والعطلات الرسمية</h3>
        <div className="grid md:grid-cols-3 gap-3">
          {row('بداية الأسبوع', sel('week_start', WD.map((n, i) => [i, n])))}
          {row('يوم صرف الأسبوعي', sel('weekly_pay_day', WD.map((n, i) => [i, n])))}
          {row('العطلة الرسمية', sel('holiday_paid', [[true, 'بأجر'], [false, 'من غير أجر']]))}
          {row('لو اشتغل في العطلة', sel('holiday_work_mode', [['NORMAL', 'يوم عادي'], ['OVERTIME', 'إضافي بمعامل'], ['EXTRA_DAY', 'أجر يوم زيادة × معامل']]))}
          {row('معامل الشغل في العطلة', numIn('holiday_work_multiplier'))}
          {row('لو اشتغل في يوم إجازته (التناوب أو الثابتة)', sel('off_day_work_mode', [['NORMAL', 'يوم عادي'], ['OVERTIME', 'إضافي بمعامل'], ['EXTRA_DAY', 'أجر يوم زيادة × معامل']]))}
          {row('معامل الشغل في يوم الإجازة', numIn('off_day_work_multiplier'))}
        </div>
        <h3 className="font-black text-sm pt-2">البضاعة والسلف</h3>
        <div className="grid md:grid-cols-3 gap-3">
          {row('سعر البضاعة للموظف', sel('goods_price_mode', [['SALE', 'سعر البيع'], ['SALE_DISCOUNT', 'سعر البيع بخصم %'], ['COST', 'التكلفة']]))}
          {row('نسبة خصم الموظفين %', numIn('goods_discount_pct'))}
          {row('السلف', sel('advance_mode', [['INSTALLMENT', 'بالقسط اللي يتحدد'], ['ALL', 'تتخصم كلها في أول مرتب']]))}
        </div>
        {canEdit && <div className="flex justify-end"><button className={btn()} onClick={save}><Save size={14} /> حفظ الإعدادات</button></div>}
      </div>
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h3 className="font-black text-sm">لستة العطلات الرسمية</h3>
        {canEdit && <div className="flex flex-wrap gap-2 items-end">
          <input type="date" className={input} value={nh.date} onChange={(e) => setNh({ ...nh, date: e.target.value })} />
          <input className={input} placeholder="اسم العطلة (مثلاً: عيد الفطر)" value={nh.name} onChange={(e) => setNh({ ...nh, name: e.target.value })} />
          <button className={btn()} disabled={!nh.date || !nh.name.trim()} onClick={addHol}><Plus size={14} /> إضافة</button>
        </div>}
        <div className="divide-y divide-slate-100">{hol.map((h) => <div key={h.id} className="flex justify-between py-2 text-sm"><span><b>{h.date}</b> · {h.name}</span>{canEdit && <button className="text-rose-600 cursor-pointer" onClick={() => delHol(h)}><Trash2 size={14} /></button>}</div>)}
          {!hol.length && <div className="text-xs text-slate-400 py-2">مفيش عطلات متسجلة</div>}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- page
const TABS = [['att', 'الحضور', Clock], ['roster', 'جدول الإجازات', CalendarDays], ['emps', 'الموظفين', Users], ['account', 'الحساب', Wallet], ['payroll', 'المرتبات', Banknote], ['report', 'تقرير الحضور', BarChart3], ['settings', 'الإعدادات', Settings]];
export default function StaffPage() {
  const [tab, setTab] = useState('att');
  const [cfg, setCfg] = useState(null); const [canEdit, setCanEdit] = useState(false); const [err, setErr] = useState('');
  const [rev, setRev] = useState(0);
  const [salUntil, setSalUntil] = useState(0); const [salBox, setSalBox] = useState(null);
  const salaryOpen = salUntil > Date.now();
  const lockSalary = () => { SALARY_TOKEN = ''; setSalUntil(0); setRev((x) => x + 1); };
  useEffect(() => { hookSalary(); return () => { SALARY_TOKEN = ''; }; }, []);
  useEffect(() => { if (!salUntil) return undefined; const t = setTimeout(lockSalary, Math.max(0, salUntil - Date.now())); return () => clearTimeout(t); }, [salUntil]);
  const unlockSalary = async () => {
    setSalBox({ ...salBox, busy: true, err: '' });
    try {
      const r = await axiosClient.post('/staff-payroll/unlock/', { password: salBox.pwd });
      SALARY_TOKEN = r.data.token; setSalUntil(Date.now() + (r.data.expires_in - 10) * 1000); setSalBox(null); setRev((x) => x + 1);
    } catch (e) { setSalBox({ ...salBox, busy: false, pwd: '', err: errOf(e) }); }
  };
  const askUnlock = () => setSalBox({ pwd: '', err: '', busy: false });
  const loadCfg = async () => { try { const r = await axiosClient.get('/staff/settings/'); setCfg(r.data.settings); setCanEdit(r.data.can_edit); } catch (e) { setErr(errOf(e)); } };
  useEffect(() => { loadCfg(); }, []);
  return (
    <div className="space-y-4" dir="rtl">
      <div className="bg-white p-4 rounded-xl border border-slate-200">
        <h1 className="text-xl font-black text-slate-800 flex items-center gap-2"><Clock size={20} className="text-emerald-600" /> الحضور والمرتبات</h1>
        <p className="text-xs text-slate-500 mt-1">صاحب الشركة بيسجل مواعيد الحضور والانصراف، والبرنامج بيحسب التأخير والخروج بدري والإضافي.</p>
        <div className="flex flex-wrap gap-1.5 mt-3">{TABS.map(([k, l, I]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-2 rounded-lg text-xs font-black cursor-pointer flex items-center gap-1.5 ${tab === k ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}><I size={14} /> {l}</button>))}
          <div className="flex-1" />
          {salaryOpen
            ? <button onClick={lockSalary} className="px-3 py-2 rounded-lg text-xs font-black cursor-pointer bg-amber-100 text-amber-800 hover:bg-amber-200">🔓 المرتبات ظاهرة لحد {new Date(salUntil).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} · قفل</button>
            : <button onClick={askUnlock} className="px-3 py-2 rounded-lg text-xs font-black cursor-pointer bg-slate-800 text-white hover:bg-slate-900">🔒 إظهار المرتبات</button>}</div>
      </div>
      <Box err={err} />
      {cfg && tab === 'att' && <AttendanceTab key={rev} settings={cfg} />}
      {cfg && tab === 'roster' && <RosterTab key={rev} settings={cfg} />}
      {tab === 'emps' && <EmployeesTab key={`e${rev}`} salaryOpen={salaryOpen} onChange={() => setRev((x) => x + 1)} />}
      {tab === 'account' && <AccountTab key={rev} />}
      {cfg && tab === 'payroll' && <PayrollTab key={`p${rev}`} settings={cfg} salaryOpen={salaryOpen} askUnlock={askUnlock} onLocked={lockSalary} />}
      {tab === 'report' && <ReportTab />}
      {cfg && tab === 'settings' && <SettingsTab settings={cfg} canEdit={canEdit} reload={loadCfg} />}
      {salBox && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setSalBox(null)}>
          <div className="bg-white rounded-xl p-4 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black">🔓 إظهار المرتبات</h3>
            <Box err={salBox.err} />
            <input autoFocus type="password" className={`${input} w-full`} placeholder="باسورد مدير" value={salBox.pwd}
              onChange={(e) => setSalBox({ ...salBox, pwd: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && salBox.pwd) unlockSalary(); }} />
            <p className="text-[11px] text-slate-400">المرتبات بتفضل ظاهرة 15 دقيقة، وبعدها بتتقفل لوحدها.</p>
            <div className="flex gap-2 justify-end"><button className={btn('slate')} onClick={() => setSalBox(null)}>رجوع</button><button className={btn()} disabled={!salBox.pwd || salBox.busy} onClick={unlockSalary}>إظهار</button></div>
          </div>
        </div>)}
    </div>
  );
}
