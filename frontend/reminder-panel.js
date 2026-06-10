const CHANNELS = ['email', 'push', 'both'];

function ReminderPanel({ lead }) {
    const { addToast } = window.useStore();
    const [reminders, setReminders] = useState([]);
    const [form, setForm] = useState({ channel: 'email', interval_hours: 24 });
    const [saving, setSaving] = useState(false);

    useEffect(() => { load(); }, [lead.id]);

    async function load() {
        try {
            const data = await window.API.getReminders(lead.id);
            setReminders(data);
        } catch { }
    }

    async function create(e) {
        e.preventDefault();
        setSaving(true);
        try {
            await window.API.createReminder(lead.id, {
                channel: form.channel,
                interval_hours: Number(form.interval_hours),
            });
            await load();
            addToast('success', 'Reminder created');
        } catch (e) {
            addToast('error', 'Failed to create reminder', e?.detail || '');
        } finally { setSaving(false); }
    }

    async function toggle(r) {
        try {
            await window.API.updateReminder(lead.id, r.id, { is_active: !r.is_active });
            await load();
        } catch { }
    }

    async function remove(r) {
        try {
            await window.API.deleteReminder(lead.id, r.id);
            await load();
        } catch { }
    }

    async function updateInterval(r, hours) {
        try {
            await window.API.updateReminder(lead.id, r.id, { interval_hours: Number(hours) });
            await load();
        } catch { }
    }

    const fmtDate = d => d ? new Date(d).toLocaleString() : '—';

    return React.createElement('div', null,
        React.createElement('div', { className: 'card' },
            React.createElement('div', { className: 'card-title' }, 'Active Reminders'),
            reminders.length === 0
                ? React.createElement('div', { style: { color: 'var(--muted)', fontSize: 13 } }, 'No reminders set')
                : reminders.map(r =>
                    React.createElement('div', {
                        key: r.id,
                        style: {
                            padding: '10px 12px', background: 'var(--bg3)', borderRadius: 6,
                            marginBottom: 8, border: `1px solid ${r.is_active ? 'var(--accent)' : 'var(--border)'}`,
                            opacity: r.is_active ? 1 : 0.5,
                        }
                    },
                        React.createElement('div', { className: 'flex items-center justify-between' },
                            React.createElement('div', { style: { fontSize: 13 } },
                                React.createElement('strong', null, `${r.channel.toUpperCase()}`),
                                React.createElement('span', { style: { color: 'var(--muted)', marginLeft: 8 } },
                                    `every `
                                ),
                                React.createElement('input', {
                                    type: 'number', min: 1, max: 720,
                                    defaultValue: r.interval_hours,
                                    onBlur: e => updateInterval(r, e.target.value),
                                    style: { width: 52, display: 'inline', padding: '2px 6px', marginLeft: 2, marginRight: 2 },
                                }),
                                React.createElement('span', { style: { color: 'var(--muted)' } }, 'hrs'),
                            ),
                            React.createElement('div', { className: 'flex gap-8' },
                                React.createElement('button', { className: 'btn btn-ghost btn-sm', onClick: () => toggle(r) },
                                    r.is_active ? 'Pause' : 'Resume'
                                ),
                                React.createElement('button', { className: 'btn btn-danger btn-sm', onClick: () => remove(r) }, 'Remove'),
                            )
                        ),
                        React.createElement('div', { style: { fontSize: 11, color: 'var(--muted)', marginTop: 6 } },
                            `Last fired: ${fmtDate(r.last_fired_at)} · Next due: ${fmtDate(r.next_due_at)}`
                        ),
                    )
                )
        ),

        React.createElement('div', { className: 'card' },
            React.createElement('div', { className: 'card-title' }, 'Add Reminder'),
            React.createElement('form', { onSubmit: create },
                React.createElement('div', { className: 'form-row' },
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Channel'),
                        React.createElement('select', {
                            value: form.channel,
                            onChange: e => setForm(f => ({ ...f, channel: e.target.value })),
                        }, CHANNELS.map(c => React.createElement('option', { key: c, value: c }, c))),
                    ),
                    React.createElement('div', { className: 'form-group' },
                        React.createElement('label', null, 'Every (hours)'),
                        React.createElement('input', {
                            type: 'number', min: 1, max: 720, value: form.interval_hours,
                            onChange: e => setForm(f => ({ ...f, interval_hours: e.target.value })),
                        }),
                    ),
                ),
                React.createElement('button', {
                    type: 'submit', className: 'btn btn-primary btn-sm', disabled: saving,
                }, saving ? 'Saving…' : '+ Add Reminder'),
            )
        )
    );
}

window.ReminderPanel = ReminderPanel;